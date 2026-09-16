import { withSupabase } from 'npm:@supabase/server'

interface BootstrapPayload {
  businessName?: string
  ownerName?: string
  slug?: string
}

function cleanSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (request, context) => {
    if (request.method !== 'POST') {
      return Response.json({ message: 'Método no permitido' }, { status: 405 })
    }

    const payload = await request.json() as BootstrapPayload
    const businessName = payload.businessName?.trim() ?? ''
    const ownerName = payload.ownerName?.trim() ?? ''
    const slug = cleanSlug(payload.slug ?? businessName)
    const claims = context.userClaims as { id?: string; sub?: string; email?: string } | undefined
    const userId = claims?.id ?? claims?.sub

    if (!userId) return Response.json({ message: 'Sesión inválida' }, { status: 401 })
    if (businessName.length < 2 || businessName.length > 80) return Response.json({ message: 'Revisá el nombre de la barbería' }, { status: 400 })
    if (ownerName.length < 2 || ownerName.length > 100) return Response.json({ message: 'Revisá tu nombre completo' }, { status: 400 })
    if (!slug || slug.length > 80) return Response.json({ message: 'Revisá el enlace de reservas' }, { status: 400 })

    const { count: businessCount, error: countError } = await context.supabaseAdmin
      .from('businesses')
      .select('id', { count: 'exact', head: true })
    if (countError) return Response.json({ message: 'No pudimos validar el alta del negocio' }, { status: 500 })
    if ((businessCount ?? 0) > 0) return Response.json({ message: 'El alta pública de dueños está cerrada' }, { status: 403 })

    const { data, error } = await context.supabaseAdmin.rpc('bootstrap_business_owner', {
      p_user_id: userId,
      p_business_name: businessName,
      p_owner_name: ownerName,
      p_business_slug: slug,
    })

    if (error) {
      const duplicated = error.code === '23505'
      return Response.json({ message: duplicated ? 'Ese enlace de reservas ya está ocupado' : error.message }, { status: duplicated ? 409 : 400 })
    }

    if (claims?.email) {
      await context.supabaseAdmin.from('profiles').update({ email: claims.email.toLowerCase() }).eq('user_id', userId)
    }

    return Response.json(data, { status: 201 })
  }),
}
