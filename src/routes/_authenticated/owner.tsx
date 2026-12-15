import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery, queryOptions } from '@tanstack/react-query';
import { statusOwner } from '@/lib/monitoramento.functions';
import { paginaHead } from '@/lib/seo';
import { PageHeader } from '@/components/app/ui';
import { SemPermissao } from '@/components/app/AppShell';
import { OwnerMfa } from '@/components/app/OwnerMfa';
import { OwnerPainel } from '@/components/app/OwnerPainel';
const autorizacao=queryOptions({queryKey:['owner-autorizacao'],queryFn:()=>statusOwner(),staleTime:0});
export const Route=createFileRoute('/_authenticated/owner')({head:()=>paginaHead('Painel do Owner','Administração exclusiva, indicadores e monitoramento protegido de acessos.'),loader:({context})=>context.queryClient.ensureQueryData(autorizacao),errorComponent:()=> <p role="alert">Não foi possível verificar o acesso ao painel. Reabra esta página.</p>,notFoundComponent:()=> <p>Painel não encontrado.</p>,component:Pagina});
function Pagina(){const {data}=useSuspenseQuery(autorizacao);if(!data.owner)return <SemPermissao/>;return <><PageHeader titulo="Painel do Owner" descricao="Administração exclusiva do proprietário · Quatro unidades"/>{data.confirmado?<OwnerPainel/>:<OwnerMfa/>}</>;}
