import ReactDOM from "react-dom/client";

import App from "./app";
import { Toaster } from "./components/ui/toast";
import MiniMonitor from "./views/mini-monitor";
import "./assets/main.css";

const root = document.getElementById("app");
if (!root) {
  throw new Error("Missing app root");
}

ReactDOM.createRoot(root).render(
  window.monitorApi ? (
    <MiniMonitor api={window.monitorApi} />
  ) : (
    <Toaster>
      <App />
    </Toaster>
  ),
);
