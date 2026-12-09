import 'dotenv/config'
import {closeRabbitMQ, connectRabbitMQ, publishMessage} from "../config/rabbitmq.js";
import database from "../config/database.js";
import {User} from "../models/User.js";
import {toPublicUser} from "../mappers/userMapper.js";


async function syncAllUsers() {

    await connectRabbitMQ()

    const users = await User.findAll()

    for (const user of users) {
        await publishMessage('user_created', toPublicUser(user))
    }
    console.log("Usuários sincronizados")
}

syncAllUsers()
    .catch((err) => {
        console.error("A sincronização de usuários falhou. Erro: ", err)
        process.exitCode = 1
    })
    .finally(async () => {
        await database.close();
        await closeRabbitMQ()
    })