import 'dotenv/config'
import {parseArgs} from 'node:util'

import database from "../config/database.js";
import {connectRabbitMQ, closeRabbitMQ} from "../config/rabbitmq.js";
import {createNewUser} from "../services/UserService.js";
import {User} from "../models/User.js";

//argumetos têm prioridade; se não vierem, usa o .env
const {values} = parseArgs({
    options: {
        name: {type: 'string'},
        email: {type: 'string'},
        password: {type: 'string'},
    }
})

const name = values.name ?? process.env.SEED_ADMIN_NAME
const email = values.email ?? process.env.SEED_ADMIN_EMAIL
const password = values.password ?? process.env.SEED_ADMIN_PASSWORD

async function seedAdmin() {
    if (!name || !email || !password) {
        throw new Error('Informe --name, --email e --password, ou SEED_ADMIN_* no .env.')
    }

    // banco vazio pode não ter nem a tabela ainda
    await database.sync()

    // idempotente: rodar duas vezes não cria dois admins
    const adminCount = await User.count({where: {role: 'admin'}})
    if (adminCount > 0) {
        console.log('Já existe um admin. Nada a fazer.')
        return
    }

    await connectRabbitMQ()
    const {user} = await createNewUser({name, email, password, role: 'admin'})
    console.log(`Admin criado: ${user.email} (id ${user.id})`)
}

seedAdmin()
    .catch((error) => {
        console.error('Falha no seed:', error)
        process.exitCode = 1
    })
    .finally(async () => {
        await closeRabbitMQ()
        await database.close()
    })