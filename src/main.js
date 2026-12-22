import "./styles/main.css";
import "./ui/actions.js";
import {connect} from "./services/realtime.js";
import {route} from "./router/router.js";

connect();
route();
