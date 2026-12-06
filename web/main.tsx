import React from "react";
import { createRoot } from "react-dom/client";
import { CloudLobby } from "../components/cloud-lobby";
import "../app/globals.css";
createRoot(document.getElementById("root")!).render(<CloudLobby />);
