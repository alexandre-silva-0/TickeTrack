import 'dotenv/config'

//app
import {app} from './app.js'

//db connection
import database from './config/database.js'

//RabbitMQ
import {connectRabbitMQ} from './config/rabbitmq.js'

const startServer = async () => {
    try {
        await connectRabbitMQ()

        await database
            .sync()
            .then(() => {
                console.log("Connection has been established successfully.")
            })

        app.listen(process.env.PORT)
        console.log('Listening on port ', process.env.PORT)
    } catch (err) {
        console.error('Falha ao iniciar o auth-service', err)
        process.exit(1)
    }
}

startServer()
