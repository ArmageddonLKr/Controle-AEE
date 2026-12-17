# Controle AEE

Sistema de gestão para psicóloga do Atendimento Educacional Especializado (AEE).

## Uso (Rafaela)

1. Acesse o sistema publicado: https://armageddonlkr.github.io/Controle-AEE/
2. Em **Crianças**, clique em **Nova Criança** para o primeiro cadastro.
3. No perfil de cada criança você registra **sessões** e **evoluções**, e exporta a ficha em PDF ou Word.
4. Os dados ficam salvos no dispositivo e funcionam offline. A **sincronização na nuvem**
   é ativada automaticamente — abra o sistema em qualquer aparelho e os dados aparecem
   sozinhos (veja o status em Configurações). O schema do banco (tabelas + funções
   `sync_pull`/`sync_aplicar`) está versionado em `supabase/migrations/`.
5. Dica: instale como aplicativo — no celular, use "Adicionar à tela inicial".

## Desenvolvimento local

```bash
npm install
npm run dev
```

## Deploy (publicação)

⚠️ **O GitHub Actions está bloqueado nesta conta** ("account locked due to a billing issue"),
então o workflow `deploy.yml` não roda automaticamente — todo job falha antes de iniciar.
Enquanto a pendência não for resolvida em [github.com/settings/billing](https://github.com/settings/billing),
o deploy é feito pela branch `gh-pages`:

1. Gere a build estática:
   ```bash
   npm run build
   ```
2. Publique o conteúdo de `out/` na branch `gh-pages` (com um arquivo `.nojekyll` na raiz):
   ```bash
   git worktree add /tmp/gh-pages gh-pages
   rm -rf /tmp/gh-pages/*
   cp -r out/. /tmp/gh-pages/
   touch /tmp/gh-pages/.nojekyll
   cd /tmp/gh-pages && git add -A && git commit -m "deploy" && git push origin gh-pages
   ```
3. Confira em **Settings → Pages** que a origem está como
   **Deploy from a branch → `gh-pages` → `/ (root)`**.

O site fica disponível em `https://armageddonlkr.github.io/Controle-AEE/` alguns minutos após o push.

Quando o bloqueio de cobrança da conta for resolvido, reative o gatilho `push` no
arquivo `.github/workflows/deploy.yml` (instruções comentadas no próprio arquivo) e
volte a origem do Pages para **GitHub Actions**.


## Segurança e dados (leia antes de publicar)

- O acesso à nuvem exige **login real** (Supabase Auth) + e-mail na tabela `acesso`. Veja `supabase/migrations/002_auth_real.sql`.
- Ordem: (1) criar a usuária em Authentication e desligar novos cadastros; (2) rodar a migração 002;
  (3) `insert into public.acesso (email) values ('email-da-usuaria');` (4) publicar o site;
  (5) **entrar primeiro no aparelho que tem os dados mais recentes** — na 1ª sincronização tudo que
  existe no aparelho sobe para a nuvem antes de qualquer substituição.
- "Sair da conta" só apaga os dados do aparelho depois de confirmar que tudo foi para a nuvem.
- Comandos: `npm run lint` (tipos), `npm test`, `npm run build`.
