import express from 'express';
import dotenv from "dotenv";
import path from "node:path";
import crypto from "node:crypto";
import {SonosDevice, SonosManager} from "@svrooij/sonos";

dotenv.config();

const app = express();

const PORT = process.env.PORT;
const ROOM_NAME = process.env.SONOS_NAME || "Media Room";
const RASP_IP = process.env.RASPBERRY_IP
const PI_SECRET = process.env.PI_SECRET

function verifySecret(req: express.Request, res:express.Response, next: express.NextFunction) {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
    
    if (!PI_SECRET || !token) {
        res.status(401).json({error: "Unauthorized"})
        return;
    }
    const tokenBuffer = Buffer.from(token)
    const secretBuffer = Buffer.from(PI_SECRET);

    if (tokenBuffer.length !== secretBuffer.length || !crypto.timingSafeEqual(tokenBuffer, secretBuffer)) {
        res.status(403).json({error: "Forbidden"})
        return;
    }
    next();
}


const manager = new SonosManager();
await manager.InitializeWithDiscovery(10);

const speaker = manager.Devices.find((device) => device.Name.toLocaleLowerCase() === ROOM_NAME.toLowerCase());

if (!speaker) {
    throw new Error(`Could not find Sonos speaker named ${ROOM_NAME}`)
}
console.log(`Connected to ${speaker.Name} at ${speaker.Host}`);

const dir = path.join(import.meta.dirname, "..", "public");
app.use("/audio", express.static(dir))

app.post("/play", verifySecret, (req, res) => {
        const mp3url = `http://${RASP_IP}:${PORT}/audio/sound.mp3`

        speaker.PlayNotification({
            trackUri: mp3url,
            onlyWhenPlaying: false,
            volume: 50
        }).catch((err) => {
            console.error("Sonos playback failed: ", err);
        })

        res.status(202).json({status: "playing", room: speaker.Name })

    
});


app.listen(PORT, () => {
    console.log("server listening on port:", PORT);
})