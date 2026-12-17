# Mais Mix Freshwatch

SUPERMERCADO MAIS MIX – SISTEMA INTELIGENTE DE CONTROLE DE VALIDADES



Quero que você desenvolva um sistema web completo, profissional e funcional chamado SUPERMERCADO MAIS MIX – CONTROLE DE VALIDADES.



O objetivo é criar uma plataforma para controlar todos os produtos do supermercado que possuem datas de validade, acompanhar os vencimentos, registrar os funcionários responsáveis pelos cadastros e enviar notificações automáticas diretamente pelo WhatsApp quando os produtos estiverem próximos de vencer.



O sistema será utilizado por vários funcionários de diferentes setores do supermercado, além da gerência.



IMPORTANTE: NÃO QUERO APENAS UM PROTÓTIPO OU UMA DEMONSTRAÇÃO VISUAL. QUERO UM SISTEMA FUNCIONAL, COM BANCO DE DADOS REAL, LOGIN, CADASTROS, HISTÓRICO, NOTIFICAÇÕES E TODAS AS FUNCIONALIDADES IMPLEMENTADAS.



1. IDENTIDADE VISUAL



Nome: Supermercado Mais Mix – Controle de Validades.



Criar uma identidade visual profissional utilizando:



- Azul como cor principal.

- Vermelho para alertas.

- Branco para o fundo e organização.

- Logotipo do Supermercado Mais Mix na tela de login e no painel principal.



O sistema deve ter aparência de software profissional de supermercado, com navegação simples, moderna e intuitiva.



Deve funcionar perfeitamente em celulares, tablets e computadores.



Idioma: português brasileiro.



2. PAINEL PRINCIPAL – DASHBOARD



Na tela inicial, apresentar um resumo geral da situação do supermercado.



Criar indicadores com:



- Total de produtos cadastrados.

- Total de lotes cadastrados.

- Produtos próximos do vencimento.

- Produtos que vencem nos próximos 7 dias.

- Produtos que vencem nos próximos 15 dias.

- Produtos que vencem nos próximos 30 dias.

- Produtos já vencidos.

- Quantidade total de unidades em risco de vencimento.

- Produtos que já receberam providências.



Criar gráficos mostrando:



- Produtos por setor.

- Produtos próximos do vencimento.

- Histórico de vencimentos.

- Quantidade de produtos vencidos por mês.



O painel deve atualizar automaticamente conforme os funcionários realizarem novos cadastros e alterações.



3. CADASTRO DE PRODUTOS



Criar uma tela completa para cadastrar produtos.



Campos obrigatórios:



- Nome do produto.

- Marca.

- Categoria.

- Código de barras (EAN).

- Data de fabricação (opcional).

- Data de validade.

- Quantidade.

- Unidade de medida.

- Setor do supermercado.

- Observações.



Permitir cadastrar produtos por digitação ou leitura de código de barras pela câmera do celular.



Criar uma função para pesquisar produtos já cadastrados.



Quando um produto já existir, permitir adicionar um novo lote com outra validade e quantidade.



ATENÇÃO: O mesmo produto pode possuir vários lotes com datas de vencimento diferentes. Cada lote precisa ter seu próprio controle independente.



Exemplo:



Produto: Maionese Hellmann's.



Lote 1: 10 unidades – validade 20/12/2026.



Lote 2: 28 unidades – validade 24/01/2027.



O sistema deverá controlar cada lote separadamente.



Permitir editar, excluir e atualizar cadastros, respeitando as permissões dos usuários e registrando todas as alterações no histórico.



4. ALERTAS AUTOMÁTICOS DE VALIDADE



O sistema deverá verificar diariamente todos os produtos cadastrados.



Criar alertas automáticos nos seguintes períodos:



- 30 dias antes do vencimento.

- 15 dias antes.

- 7 dias antes.

- 3 dias antes.

- No dia do vencimento.

- Após o vencimento.



Criar classificação visual:



VERDE: mais de 30 dias para vencer.



AMARELO: entre 16 e 30 dias.



LARANJA: entre 8 e 15 dias.



VERMELHO: entre 1 e 7 dias.



VERMELHO ESCURO: produto vencido.



Os alertas devem aparecer no painel principal e na página de notificações.



Permitir configurar os períodos de antecedência.



Utilizar o fuso horário de São Paulo (America/Sao_Paulo).



Não enviar notificações duplicadas para o mesmo lote e etapa de alerta.



5. NOTIFICAÇÕES DIRETAMENTE PELO WHATSAPP



Essa é uma das funções mais importantes do sistema.



Quero que o sistema envie mensagens automáticas diretamente pelo WhatsApp dos responsáveis cadastrados.



Implementar integração real com a API oficial do WhatsApp Business Cloud API ou um provedor oficial compatível.



Criar uma tela para cadastrar:



- Nome do responsável.

- Número do WhatsApp com DDD.

- Setor responsável.

- Tipos de notificações que deseja receber.

- Ativar ou desativar notificações.



Permitir cadastrar vários números de WhatsApp.



O administrador poderá escolher quem receberá cada alerta.



Exemplo de mensagem automática:



🚨 ALERTA DE VALIDADE – MAIS MIX



Produto: Maionese Hellmann's



Marca: Hellmann's



Quantidade: 28 unidades.



Validade: 24/01/2027.



Dias restantes: 7 dias.



Setor: Mercearia.



Responsável pelo cadastro: João.



ATENÇÃO! Este produto está próximo do vencimento. Verifique a mercadoria e tome as providências necessárias.



As mensagens deverão ser enviadas automaticamente, sem que seja necessário abrir o sistema.



Criar histórico de notificações com:



- Data e horário do envio.

- Número que recebeu.

- Produto relacionado.

- Status do envio.

- Confirmação de entrega quando disponibilizada pelo provedor.

- Erros de envio.



Utilizar agendamento automático no servidor, credenciais protegidas e modelos de mensagens aprovados pelo WhatsApp quando necessário.



Não simular envios. A integração deve ser real e configurável.



6. SISTEMA MULTIUSUÁRIO – VÁRIOS FUNCIONÁRIOS



O sistema será utilizado por várias pessoas ao mesmo tempo.



Criar sistema de cadastro de funcionários com login e senha individuais.



Cada funcionário deverá possuir:



- Nome completo.

- Usuário de acesso.

- Senha individual.

- Setor de trabalho.

- Cargo.

- Nível de permissão.



Criar três níveis de acesso:



ADMINISTRADOR:



- Acesso completo ao sistema.

- Cadastrar e excluir funcionários.

- Configurar notificações.

- Visualizar todos os setores.

- Consultar todos os relatórios.

- Gerenciar permissões.



GERÊNCIA:



- Visualizar todos os produtos.

- Acompanhar todos os setores.

- Consultar relatórios.

- Acompanhar funcionários e movimentações.

- Visualizar alertas.



FUNCIONÁRIO:



- Cadastrar produtos e lotes.

- Consultar produtos.

- Atualizar quantidades conforme permissão.

- Consultar produtos próximos do vencimento.

- Registrar providências realizadas.



O sistema deverá permitir vários funcionários conectados simultaneamente.



7. HISTÓRICO DE RESPONSABILIDADE



ESSA FUNÇÃO É OBRIGATÓRIA.



Quero que fique registrado exatamente quem realizou cada operação.



Sempre que alguém cadastrar um produto, o sistema deverá salvar automaticamente:



- Nome do funcionário.

- Data do cadastro.

- Horário do cadastro.

- Produto cadastrado.

- Marca.

- Código de barras.

- Data de validade.

- Quantidade.

- Setor.



Também registrar:



- Quem alterou a validade.

- Quem alterou a quantidade.

- Quem editou o produto.

- Quem excluiu um cadastro.

- Quem realizou uma baixa.

- Quem registrou uma providência.



Criar uma página chamada HISTÓRICO DE ATIVIDADES.



A gerência deverá conseguir pesquisar por funcionário, produto, setor e período.



Exemplo:



Produto: Maionese Hellmann's.



Cadastrado por: Artur.



Data: 18/11/2026.



Horário: 14:35.



Setor: Mercearia.



O registro deverá ser automático, sem depender do funcionário preencher o próprio nome.



Utilizar o usuário autenticado para identificar o responsável.



O histórico deverá ser protegido contra alterações e exclusões por funcionários comuns.



8. CONTROLE POR SETOR



Criar categorias de setores:



- Mercearia.

- Açougue.

- Padaria.

- Hortifruti.

- Frios e laticínios.

- Bebidas.

- Limpeza.

- Higiene pessoal.

- Congelados.

- Outros.



Cada produto deverá estar associado ao seu setor.



Permitir que a gerência visualize todos os setores e que os responsáveis acompanhem os produtos de seus respectivos setores.



9. PRODUTOS PRÓXIMOS DO VENCIMENTO



Criar uma página exclusiva chamada PRÓXIMOS DO VENCIMENTO.



Apresentar uma tabela organizada com:



- Nome do produto.

- Marca.

- Código de barras.

- Quantidade.

- Data de validade.

- Dias restantes.

- Setor.

- Funcionário responsável pelo cadastro.

- Status.



Ordenar automaticamente do vencimento mais próximo para o mais distante.



Criar filtros por:



- Nome.

- Marca.

- Código de barras.

- Setor.

- Funcionário.

- Período de vencimento.

- Status.



Permitir pesquisa rápida.



10. CONTROLE DE PRODUTOS VENCIDOS



Criar uma página exclusiva para produtos vencidos.



Mostrar:



- Nome do produto.

- Marca.

- Quantidade.

- Data de vencimento.

- Setor.

- Responsável pelo cadastro.

- Situação atual.



Destacar os produtos vencidos em vermelho.



Permitir registrar o que foi feito com cada produto.



11. CONTROLE DE PERDAS E PROVIDÊNCIAS



Criar uma função chamada CONTROLE DE PERDAS.



Permitir registrar:



- Produto.

- Quantidade retirada.

- Motivo.

- Data.

- Funcionário responsável.

- Observações.



Motivos:



- Produto vencido.

- Produto próximo do vencimento retirado.

- Produto avariado.

- Devolução.

- Outros.



Criar histórico de todas as providências.



12. RELATÓRIOS PROFISSIONAIS



Criar relatórios para a gerência.



Relatórios disponíveis:



- Produtos cadastrados.

- Produtos próximos do vencimento.

- Produtos vencidos.

- Produtos por setor.

- Produtos cadastrados por funcionário.

- Produtos alterados por funcionário.

- Histórico de perdas.

- Histórico de providências.

- Produtos que receberam alertas.



Permitir filtrar por datas, setores e funcionários.



Permitir exportar em PDF e Excel.



Criar opção de impressão com tabelas legíveis, organizadas e profissionais.



13. LEITOR DE CÓDIGO DE BARRAS



Implementar leitura de código de barras utilizando a câmera do celular.



Ao escanear um produto já cadastrado, abrir sua ficha automaticamente.



Permitir adicionar novos lotes e novas validades sem repetir o cadastro principal.



Se o código não estiver cadastrado, permitir criar um novo produto.



14. BANCO DE DADOS E TECNOLOGIA



Utilizar Supabase para:



- Banco de dados.

- Autenticação.

- Cadastro de usuários.

- Cadastro de produtos.

- Controle de lotes.

- Histórico de operações.

- Armazenamento de notificações.

- Registro de perdas.



Criar tabelas organizadas para produtos, lotes, usuários, setores, movimentações, notificações e responsáveis.



Implementar políticas de segurança RLS para proteger os dados e respeitar as permissões de cada usuário.



Utilizar funções de servidor e agendamento automático para verificar vencimentos e enviar alertas.



As credenciais da integração com WhatsApp nunca devem ficar expostas no navegador.



15. MENU PRINCIPAL



Criar um menu lateral com as seguintes opções:



1. Início.

2. Cadastrar produto.

3. Produtos cadastrados.

4. Próximos do vencimento.

5. Produtos vencidos.

6. Controle de perdas.

7. Histórico de atividades.

8. Notificações.

9. Relatórios.

10. Funcionários.

11. Responsáveis pelo WhatsApp.

12. Configurações.



16. FUNCIONAMENTO E QUALIDADE



O sistema deverá:



- Funcionar em celulares e computadores.

- Ter carregamento rápido.

- Salvar os dados automaticamente.

- Atualizar os indicadores do painel.

- Permitir vários usuários simultaneamente.

- Ter pesquisa rápida.

- Ter filtros funcionais.

- Ter formulários com validação.

- Impedir cadastros com datas inválidas.

- Não perder os dados quando a página for fechada.

- Registrar todas as operações importantes.

- Ter tratamento de erros.

- Ter segurança de acesso.



Criar uma tela de login profissional com o nome Supermercado Mais Mix.



Criar alguns produtos fictícios para testar o funcionamento, mas permitir removê-los.



17. ENTREGA FINAL



Quero um sistema realmente funcional, não apenas telas bonitas.



Desenvolva primeiro a estrutura completa, banco de dados e autenticação. Depois implemente os cadastros, controle de lotes, histórico de funcionários, alertas automáticos, integração com WhatsApp e relatórios.



Não considere uma funcionalidade concluída enquanto ela não estiver funcionando de verdade.



Caso alguma integração dependa de credenciais externas, criar toda a estrutura necessária e apresentar claramente o que precisa ser configurado para ativá-la.



O objetivo é transformar o controle de validades do SUPERMERCADO MAIS MIX em um sistema inteligente, profissional e confiável, que permita acompanhar todos os produtos, identificar quem realizou cada cadastro e evitar perdas por vencimento de mercadorias.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://mais-mix-freshwatch.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8310e191-b8f7-525c-847a-54b642c26f48).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
