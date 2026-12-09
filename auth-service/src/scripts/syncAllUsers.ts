import 'dotenv/config'
import database from "../config/database.js";
import {closeRabbitMQ, connectRabbitMQ, publishMessage} from "../config/rabbitmq.js";
import {User} from "../models/User.js";


async function syncAllUsers() {

    await database.sync();
    await connectRabbitMQ()

    const users = await User.findAll()

    for (const user of users) {
        await publishMessage('user_created', {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        })
    }
    console.log("Usuários sincronizados")
}

syncAllUsers()
    .catch((err) => {
        console.error("A sincronização de usuários falhou. Erro: ", err)
    })
    .finally(async () => {
        await database.close();
        await closeRabbitMQ()
    })