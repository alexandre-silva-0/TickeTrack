import 'dotenv/config'
import {app} from "./app.js";

//config
import {connectRabbitMQ, consumeMessage} from './config/rabbitmq.js'
import database from './config/database.js'

//repository
import {registerNewUser} from './repositories/UserRepository.js'

const startServer = async () => {
    try {
        await connectRabbitMQ()
        consumeMessage('user_created', async (data) => {
            console.log(data)
            await registerNewUser(data)
        })

        await database
            .sync()
        // .sync({ force: true })

        app.listen(process.env.PORT)
        console.log("Listening on port", process.env.PORT)
    } catch (error) {
        console.error(error)
        process.exit(1)
    }
}

startServer()