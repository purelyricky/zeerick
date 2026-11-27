import { Commands } from "../../commands"
import { Runtime } from "../../../framework/runtime"
import { runCore } from "./core"

export default Runtime.handler(Commands.commands.books.commands.convert, () => runCore("books"))
