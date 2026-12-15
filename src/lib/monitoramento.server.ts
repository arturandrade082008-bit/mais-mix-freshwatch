import { getRequestHeader } from '@tanstack/react-start/server';
import { informacoesDispositivo } from './monitoramento';
export async function registrarEvento(evento: string, userId: string | null, identificacao = '', sessionId: string | null = null, recurso: string | null = null, referencia: string | null = null) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const tecnico = informacoesDispositivo(getRequestHeader('user-agent') ?? '');
  const { error } = await supabaseAdmin.from('acesso_eventos').insert({ evento, user_id: userId, identificacao: identificacao.slice(0,60), session_id: sessionId, recurso, referencia, ...tecnico });
  if (error) throw new Error('Não foi possível registrar o evento de segurança.');
}
