import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { runCore } from "./core"

export default Runtime.handler(Commands.commands.library.commands.list, () => runCore("library"))
