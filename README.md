# Hydra Lab — alvo de login (Node + JWT + MongoDB)

App de login (registro / login / area protegida) para praticar brute force com
`hydra`. Autenticacao via **JWT em cookie httpOnly**, contas no **MongoDB**.
Use somente em alvo autorizado — atacar terceiros e crime.

## Rotas
- `GET/POST /register` — cria usuario (senha com hash scrypt)
- `GET/POST /login` — autentica; sucesso seta cookie `token` (JWT). Falha = HTTP 200 com `Credenciais invalidas`
- `GET /success` — area protegida; exige JWT valido no cookie
- `GET /logout` — limpa o cookie

## Arquitetura
- `server.js` — rotas, JWT, hashing
- `db.js` — camada de dados; `STORE=mongo` (padrao, Mongoose) ou `STORE=memory` (teste)
- `models/User.js` — schema Mongoose (`username` unico, `password`)

## Rodar local
Precisa de um MongoDB rodando.
```bash
npm install
cp .env.example .env   # ajuste MONGODB_URI e JWT_SECRET
SEED_WEAK_USER=1 npm start   # cria admin/123456 como alvo
```
Sem instalar Mongo? Suba tudo com Docker (secao abaixo) ou use Atlas no MONGODB_URI.

## Hydra
```bash
hydra -l admin -P /usr/share/wordlists/rockyou.txt \
  SEU_HOST http-post-form \
  "/login:username=^USER^&password=^PASS^:Credenciais invalidas"
```
`Credenciais invalidas` e o marcador de FALHA. Em HTTPS use `https-post-form`.

## Deploy
Tudo por variaveis de ambiente (ver `.env.example`):
- `MONGODB_URI` — string de conexao (Atlas recomendado p/ deploy gerenciado).
- `JWT_SECRET` — **defina** fixo; sem ele os tokens invalidam a cada restart.
- `NODE_ENV=production` — liga cookie `secure` (HTTPS; ja tem `trust proxy`).
- `SEED_WEAK_USER` — `0` por padrao; em deploy publico admin/123456 e porta aberta real.

### Docker (app + MongoDB juntos)
```bash
docker compose up --build
```
Sobe o app na :3000 e um MongoDB com volume persistente.
