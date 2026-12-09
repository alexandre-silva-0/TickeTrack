# auth-service

Serviço de autenticação e gestão de usuários do TickeTrack. Ele cuida do login, emite o token de sessão, controla os papéis dos usuários e publica eventos no RabbitMQ para que os outros serviços mantenham sua própria cópia dos usuários.

Não existe cadastro público: só um admin cria usuários. O primeiro admin é criado pelo script de seed (veja [Primeiro admin](#primeiro-admin)).

## Tecnologias

- Node.js + TypeScript (ESM), executado com `tsx`
- Express 5
- MySQL com Sequelize (`sequelize-typescript`)
- RabbitMQ (`amqplib`)
- JWT (`jsonwebtoken`) em cookie `httpOnly`
- Senhas com `bcrypt-ts`
- Validação com `express-validator`
- Testes com Vitest + Supertest

## Como rodar

### Pré-requisitos

- Node.js 22 ou mais recente
- Um MySQL acessível, com o banco já criado (as tabelas são criadas pelo serviço)
- Um RabbitMQ acessível

### Passos

```bash
cd auth-service
npm install
# crie o arquivo .env (veja a próxima seção)
npm start
```

O `npm start` roda o `tsx watch`, que reinicia o serviço a cada arquivo salvo.

Na inicialização, o serviço conecta no RabbitMQ, cria as tabelas que faltarem (`sequelize.sync()`) e só então abre a porta. Se o banco ou o RabbitMQ estiverem indisponíveis, ele encerra com código 1 em vez de subir pela metade.

### Variáveis de ambiente

Crie um `.env` na pasta `auth-service`:

| Variável | Para que serve | Exemplo |
|---|---|---|
| `PORT` | Porta HTTP do serviço | `3000` |
| `DB_HOST` | Host do MySQL | `localhost` |
| `DB_PORT` | Porta do MySQL | `3306` |
| `DB_NAME` | Nome do banco | `auth` |
| `DB_USER` | Usuário do MySQL | `auth_user` |
| `DB_PSSWD` | Senha do MySQL | |
| `JWT_SECRET` | Segredo usado para assinar os tokens. Obrigatório: sem ele o serviço não sobe | |
| `RABBITMQ_URL` | URL de conexão do RabbitMQ | `amqp://usuario:senha@localhost:5672` |
| `NODE_ENV` | Use `development` localmente. Fora disso, o cookie é marcado como `Secure` e só trafega por HTTPS | `development` |
| `SEED_ADMIN_NAME` | Nome do primeiro admin (só para o seed) | `Admin` |
| `SEED_ADMIN_EMAIL` | E-mail do primeiro admin (só para o seed) | `admin@ticketrack.local` |
| `SEED_ADMIN_PASSWORD` | Senha do primeiro admin (só para o seed) | |

O `.env` está no `.gitignore` e nunca deve ser commitado.

### Primeiro admin

Com o banco vazio, ninguém consegue criar usuários, porque a rota de criação exige um admin. O seed resolve isso:

```bash
npm run seed:admin
```

Ele usa as variáveis `SEED_ADMIN_*` do `.env`. Também dá para passar os dados como argumentos, que têm prioridade:

```bash
npm run seed:admin -- --name "Admin" --email admin@ticketrack.local --password "uma-senha-forte"
```

O script é idempotente: se já existir um admin, ele não faz nada. O admin criado também gera o evento `user_created`, então os outros serviços o recebem normalmente.

Como qualquer usuário novo, o admin do seed nasce com `mustChangePassword: true`: no primeiro login ele precisa trocar a senha antes de usar as outras rotas (veja [Troca de senha obrigatória](#troca-de-senha-obrigatória)).

#### Banco criado antes da troca de senha obrigatória

O `sequelize.sync()` cria tabelas que não existem, mas não altera as que já existem. Se o seu banco foi criado antes da coluna `mustChangePassword`, toda consulta ao usuário vai falhar com coluna desconhecida. Rode uma vez:

```sql
ALTER TABLE user ADD COLUMN mustChangePassword BOOLEAN NOT NULL DEFAULT false;
```

O `DEFAULT false` faz com que os usuários que já existiam não sejam obrigados a trocar a senha. Os criados depois disso recebem `true` pelo model.

### Sincronizar usuários com os outros serviços

Os outros serviços mantêm uma cópia dos usuários a partir do evento `user_created`. Se essa cópia se perder, por exemplo depois de recriar o banco do ticket-service, republique todos os usuários:

```bash
npm run sync:users
```

O script publica um `user_created` para cada usuário do banco, no mesmo formato da criação, e encerra com código 1 se algo falhar. Ele não fica exposto na API: é uma operação de manutenção, rodada por quem tem acesso ao servidor.

### Scripts

| Comando | O que faz |
|---|---|
| `npm start` | Sobe o serviço em modo watch |
| `npm run seed:admin` | Cria o primeiro admin |
| `npm run sync:users` | Republica um `user_created` para cada usuário do banco |
| `npm test` | Roda os testes em modo watch |
| `npm run test:run` | Roda os testes uma vez |

## Autenticação

O login devolve o token num cookie chamado `token`:

- `httpOnly`: o JavaScript do navegador não consegue ler o cookie
- `sameSite: strict`
- validade de 1 dia, igual à do JWT

O JWT carrega `{ id, role, mustChangePassword }`. As rotas protegidas leem o token do cookie, então o cliente só precisa enviar os cookies junto com a requisição. Em `fetch`, isso é `credentials: 'include'`.

### Papéis

| Papel | Valor |
|---|---|
| Cliente | `customer` |
| Agente | `agent` |
| Supervisor | `supervisor` |
| Administrador | `admin` |

As rotas de gestão de usuários são exclusivas do `admin`.

### Troca de senha obrigatória

Não existe cadastro público: o admin cria o usuário com uma senha temporária. Por isso todo usuário novo (inclusive o admin do seed) nasce com `mustChangePassword: true`.

Enquanto esse campo estiver `true`, o usuário consegue fazer login, mas todas as rotas protegidas respondem **403** `"Você deve trocar sua senha antes de continuar."`, com exceção de `PATCH /api/users/me/password`. O logout, que é público, também continua funcionando. O fluxo é:

1. `POST /api/auth/login` com a senha temporária. A resposta traz `mustChangePassword: true`, que o front usa para mostrar a tela de troca.
2. `PATCH /api/users/me/password` com a senha atual e a nova. O serviço grava a nova senha, marca `mustChangePassword: false` e devolve um cookie novo, já com o token atualizado.
3. A partir daí as rotas funcionam normalmente, sem precisar logar de novo.

O mesmo fluxo pelo terminal, com o `curl` guardando o cookie em `cookies.txt` (o serviço local precisa estar com `NODE_ENV=development`, senão o cookie sai marcado como `Secure` e não trafega em HTTP):

```bash
# 1. login com a senha temporária: a resposta traz "mustChangePassword": true
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"bruno@empresa.com","password":"senha-temporaria"}' \
  http://localhost:3000/api/auth/login

# antes da troca, as rotas protegidas respondem 403
curl -b cookies.txt http://localhost:3000/api/users/me

# 2. troca da senha: o cookie novo substitui o antigo em cookies.txt
curl -b cookies.txt -c cookies.txt -X PATCH -H "Content-Type: application/json" \
  -d '{"currentPassword":"senha-temporaria","password":"senha-nova","confirmPassword":"senha-nova"}' \
  http://localhost:3000/api/users/me/password

# 3. agora as rotas respondem normalmente
curl -b cookies.txt http://localhost:3000/api/users/me
```

## Endpoints

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| `POST` | `/api/auth/login` | Público | Faz login e define o cookie |
| `POST` | `/api/auth/logout` | Público | Apaga o cookie |
| `GET` | `/api/users/me` | Logado | Dados do usuário logado |
| `PATCH` | `/api/users/me/password` | Logado | Troca a senha do usuário logado |
| `GET` | `/api/users` | Admin | Lista os usuários |
| `POST` | `/api/users` | Admin | Cria um usuário |
| `PATCH` | `/api/users/:id/role` | Admin | Altera o papel de um usuário |

### `POST /api/auth/login`

```json
{
  "email": "ana@empresa.com",
  "password": "senha123"
}
```

**200** (e o cookie `token` na resposta):

```json
{
  "msg": "Login realizado com sucesso.",
  "data": {
    "id": 1,
    "name": "Ana",
    "email": "ana@empresa.com",
    "role": "agent",
    "mustChangePassword": false
  }
}
```

Se `mustChangePassword` vier `true`, o próximo passo é trocar a senha (veja [Troca de senha obrigatória](#troca-de-senha-obrigatória)).

Erros: **401** e-mail ou senha incorretos; **422** campos inválidos.

### `POST /api/auth/logout`

**204**, sem corpo. Apaga o cookie.

### `GET /api/users/me`

**200**:

```json
{
  "data": {
    "id": 1,
    "name": "Ana",
    "email": "ana@empresa.com",
    "role": "agent",
    "mustChangePassword": false,
    "createdAt": "2026-12-01T12:00:00.000Z",
    "updatedAt": "2026-12-01T12:00:00.000Z"
  }
}
```

Erros: **401** sem cookie ou com token inválido/expirado; **403** precisa trocar a senha antes; **404** o usuário do token não existe mais.

### `PATCH /api/users/me/password`

Troca a senha do usuário logado. É a única rota protegida liberada enquanto `mustChangePassword` estiver `true`.

```json
{
  "currentPassword": "senha-temporaria",
  "password": "nova-senha",
  "confirmPassword": "nova-senha"
}
```

Validações:

- `currentPassword`, `password` e `confirmPassword` são obrigatórios
- `password` precisa ter no mínimo 6 caracteres e ser diferente de `currentPassword`
- `confirmPassword` precisa ser igual a `password`

**200** (e um cookie `token` novo, com `mustChangePassword: false`):

```json
{
  "msg": "Senha atualizada com sucesso."
}
```

Erros: **401** sem cookie, com token inválido/expirado ou quando o usuário do token não existe mais; **422** campos inválidos, senhas diferentes, nova senha igual à atual ou senha atual incorreta (`"A senha atual informada está incorreta."`).

### `GET /api/users`

**200**: `{ "data": [ ...usuários ] }`, no mesmo formato do `/me`.

Erros: **401** não logado; **403** precisa trocar a senha antes, ou não é admin.

### `POST /api/users`

```json
{
  "name": "Bruno",
  "email": "bruno@empresa.com",
  "password": "senha123",
  "confirmPassword": "senha123",
  "role": "customer"
}
```

A senha precisa ter no mínimo 6 caracteres, e `role` precisa ser um dos [papéis](#papéis).

**201**:

```json
{
  "msg": "Usuário criado com sucesso.",
  "data": { "id": 2, "name": "Bruno", "email": "bruno@empresa.com", "role": "customer" }
}
```

Publica o evento `user_created`.

Erros: **401** não logado; **403** precisa trocar a senha antes, ou não é admin; **409** e-mail já cadastrado; **422** campos inválidos ou senhas diferentes.

### `PATCH /api/users/:id/role`

```json
{ "role": "supervisor" }
```

**200**: `{ "msg": "Papel do usuário atualizado com sucesso." }`

Publica o evento `user_role_updated`.

Um admin não pode alterar o próprio papel. Isso garante que o sistema nunca fique sem admin.

Erros: **401** não logado; **403** precisa trocar a senha antes, não é admin, ou está tentando alterar o próprio papel; **404** usuário não encontrado; **422** id ou papel inválido.

## Formato das respostas

Sucesso:

```json
{ "msg": "mensagem opcional", "data": "conteúdo opcional" }
```

Respostas **204** não têm corpo.

Erro:

```json
{ "error": "Dados inválidos.", "details": ["Insira um e-mail válido."] }
```

O campo `details` só aparece nos erros de validação (**422**), com uma mensagem por campo inválido.

| Status | Quando acontece |
|---|---|
| 400 | JSON mal formado no corpo da requisição |
| 401 | Sem cookie, token inválido ou expirado, ou credenciais erradas no login |
| 403 | O usuário não tem permissão para a ação, ou ainda precisa trocar a senha |
| 404 | Rota inexistente ou recurso não encontrado |
| 409 | Conflito, como e-mail já cadastrado |
| 422 | Dados de entrada inválidos |
| 500 | Erro inesperado. O detalhe fica só no log do servidor |

## Eventos publicados

O serviço publica mensagens JSON em filas duráveis do RabbitMQ:

| Fila | Quando | Conteúdo |
|---|---|---|
| `user_created` | Um usuário é criado (pela API ou pelo seed), ou pelo script `sync:users` | `{ "id", "name", "email", "role" }` |
| `user_role_updated` | O papel de um usuário muda | `{ "id", "role" }` |

O ticket-service consome a fila `user_created` para manter a própria tabela de usuários.

Nenhum evento carrega a senha nem o hash dela.

## Estrutura

```
src/
├── index.ts          # inicia o serviço: RabbitMQ, banco e porta HTTP
├── app.ts            # monta o Express (usado também pelos testes)
├── config/           # conexões com MySQL e RabbitMQ
├── routes/           # rotas e middlewares de cada uma
├── controllers/      # leem a requisição e montam a resposta
├── services/         # regras de negócio
├── repositories/     # acesso ao banco
├── mappers/          # conversão do model para o formato público (sem o hash)
├── models/           # model User e a lista de papéis (ROLES)
├── middlewares/      # autenticação, validação e tratamento de erros
├── validators/       # regras do express-validator
├── dtos/             # tipos de entrada e saída
├── errors/           # AppError
├── utils/            # JWT, cookie, bcrypt e respostas padronizadas
├── scripts/          # seed do primeiro admin e sincronização de usuários
└── tests/            # testes unitários e de integração
```

Uma requisição passa por **rota → middlewares → controller → service → repository**. As regras de negócio ficam nos services. Os controllers só lidam com HTTP.

## Testes

```bash
npm run test:run
```

São testes unitários (services e middlewares) e de integração (rotas, via Supertest). Banco e RabbitMQ são simulados com mocks, então os testes não precisam de nenhum dos dois rodando nem de `.env`. O `JWT_SECRET` dos testes vem do `vitest.config.ts`.
