import  express  from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import userRouter from "./routes/user.router.js";
import videoRouter from "./routes/video.router.js"


const app = express();

app.use(cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true
}))

app.use(express.json({limit: "16kb"}))
app.use(express.urlencoded({extended: true, limit: "16kb"}))
app.use(express.static("public"))
app.use(cookieParser())

app.use("/user",userRouter)
app.use("/video",videoRouter)

export default app;