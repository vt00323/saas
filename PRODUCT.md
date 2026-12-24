# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary user: dono de barbearia no Brasil. Situation: toma conta do negócio sozinho ou com poucos funcionários, precisa organizar agendamentos, finanças, equipe e clientes sem perder tempo com processos manuais. Job: manter a operação rodando, reduzir faltas, acompanhar faturamento e comissões, e oferecer uma experiência profissional aos clientes.

## Product Purpose

Barber Foundry é um SaaS de gestão completa para barbearias brasileiras: agendamento online 24h, comandas digitais, controle financeiro (contas a pagar/receber, fluxo de caixa, relatórios), gestão de profissionais, catálogo de produtos, notificações via WhatsApp, galeria de cortes e pagamento antecipado via PIX/cartão (Mercado Pago). Existe para substituir agendas de papel, planilhas e WhatsApp disperso por um painel único, acessível no celular e no computador, sem instalação.

## Positioning

Feito para a realidade brasileira: WhatsApp como canal de lembretes, PIX e Mercado Pago para pagamento antecipado, copy e suporte em português. Tudo em um só lugar (agenda + financeiro + comandas + galeria + WhatsApp), com ativação imediata, sem fidelidade e sem instalação. Source Foundry é a empresa responsável pela marca; Barber Foundry é o produto (SaaS).

## Operating Context

Barbearias e salões de beleza no Brasil. Ambiente de uso: celular do dono/profissional no salão, computador no escritório. Integra com WhatsApp (notificações), Mercado Pago (pagamentos antecipados), Supabase (auth, dados, RLS). Clientes finais agendam pelo link público da barbearia.

## Capabilities and Constraints

- Auth via Supabase (email/senha, recuperação, MFA opcional).
- Planos públicos carregados via RPC `get_public_plans` e config via `get_public_billing_config`.
- Painel admin (`/admin/*`) com dashboard, agendamentos, barbeiros, serviços, produtos, comandas, financeiro, relatórios, galeria, configurações.
- Painel owner (`/owner/*`) para gestão multi-tenant.
- Rotas públicas por slug da barbearia (`/:slug`, `/:slug/agendar`, `/:slug/produtos`).
- Pagamento antecipado configurável (valor fixo ou percentual).
- Agendamento recorrente, bloqueio de horários, expedientes.

Restrições duráveis:
- Identidade visual azul do painel interno (admin/owner) deve ser preservada — não alterar tokens globais.
- Schema Supabase, RLS, autenticação e integrações não podem ser alterados sem necessidade.
- Biblioteca de UI: shadcn/ui + Radix (não introduzir novas dependências).
- Homepage pode ter identidade própria, mas isolada (tokens específicos, ex.: escopo `.landing`).

## Brand Commitments

- Nome do produto: Barber Foundry. Empresa responsável: Source Foundry (distinção obrigatória).
- Voz: profissional, direta, em português brasileiro, sem jargão técnico para o cliente final.
- Identidade interna (painel) permanece azul. Homepage pode ter paleta própria desde que isolada.
- Assets de marca: logo/nome em navbar e footer; favicon.

## Evidence on Hand

- Codebase React + Vite + Tailwind + shadcn/ui + Supabase.
- Testes unitários em `src/test/` (example, sanitize, useRole).
- Planos e config vêm do banco (RPCs públicas), não inventar preços/benefícios.
- Depoimentos existentes são nomes de barbearias (Giovanelli Barber, Espaço da Barba, Elite Barbershop) — sem fotos/verificação real.
- WhatsApp de contato atual é placeholder (5511999999999) — não publicar como real.

## Product Principles

1. Preservar funcionalidade e regras de negócio existentes em toda mudança visual.
2. Identidade visual da homepage é isolada; painel interno mantém azul.
3. Dados comerciais (preços, limites, planos) vêm do Supabase — nunca inventar.
4. Acessibilidade e responsividade são requisitos, não opcionais.
5. Prova social apenas com dados reais; não simular clientes ou resultados.

## Accessibility & Inclusion

- Suporte a tema claro/escuro (ThemeContext).
- Responsividade para desktop, notebook, tablet e smartphone.
- Preferir `prefers-reduced-motion` para animações.
- Navegação por teclado (Esc para fechar menus, skip link).
- Textos em português brasileiro.
