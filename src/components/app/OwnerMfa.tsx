import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Painel } from './ui';

export function OwnerMfa() {
 const qc=useQueryClient();
 const [cadastro,setCadastro]=useState<{id:string;qr:string}|null>(null);
 const [codigo,setCodigo]=useState('');const [ocupado,setOcupado]=useState(false);
 const {data:fatores,isPending,error}=useQuery({queryKey:['owner-fatores'],retry:false,queryFn:async()=>{const {data,error}=await supabase.auth.mfa.listFactors();if(error)throw error;return data;}});
 const fator=fatores?.totp[0];
 async function cadastrar(){setOcupado(true);try{
  // Fatores não verificados podem ser retomados removendo somente a configuração incompleta.
  for(const f of fatores?.all.filter(f=>f.status==='unverified' && f.factor_type==='totp') ?? []){const {error}=await supabase.auth.mfa.unenroll({factorId:f.id});if(error)throw error;}
  const {data,error}=await supabase.auth.mfa.enroll({factorType:'totp',friendlyName:'Mais Mix OWNER',issuer:'Mais Mix'});if(error)throw error;
  setCadastro({id:data.id,qr:data.totp.qr_code});
 }catch(e){toast.error(e instanceof Error?e.message:'Não foi possível iniciar a configuração.');}finally{setOcupado(false);}}
 async function verificar(e:React.FormEvent){e.preventDefault();const id=fator?.id ?? cadastro?.id;if(!id)return;setOcupado(true);try{const {error}=await supabase.auth.mfa.challengeAndVerify({factorId:id,code:codigo});if(error)throw error;setCadastro(null);setCodigo('');await qc.invalidateQueries({queryKey:['owner-autorizacao']});await qc.invalidateQueries({queryKey:['owner-fatores']});toast.success('Identidade confirmada em dois fatores.');}catch{toast.error('Código inválido ou expirado. Use o código atual do autenticador.');}finally{setOcupado(false);}}
 return <Painel titulo="Proteção em dois fatores"><p className="mb-4 text-sm text-muted-foreground">Para consultar informações dos funcionários, confirme sua identidade com um aplicativo autenticador. Não compartilhe o QR code. As demais funções existentes permanecem disponíveis.</p>
 {error && <p role="alert">Não foi possível consultar a autenticação. Tente novamente.</p>}
 {!fator && !cadastro && <Button disabled={ocupado||isPending||!!error} onClick={cadastrar}>Configurar aplicativo autenticador</Button>}
 {cadastro && <div className="space-y-3"><p>Escaneie este código no seu aplicativo autenticador e informe os seis números exibidos.</p><img src={cadastro.qr} alt="QR code de configuração do autenticador" width={240} height={240} className="rounded-lg bg-white" /></div>}
 {(fator||cadastro)&&<form className="mt-4 max-w-sm space-y-3" onSubmit={verificar}><Label htmlFor="codigo-owner">Código do autenticador</Label><Input id="codigo-owner" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={codigo} onChange={e=>setCodigo(e.target.value.replace(/\D/g,''))}/><Button disabled={ocupado||codigo.length!==6} type="submit">Confirmar identidade</Button></form>}
 <p className="mt-4 text-xs text-muted-foreground">Mantenha o backup do seu aplicativo autenticador. Esta tela não remove fatores já confirmados.</p></Painel>;
}
