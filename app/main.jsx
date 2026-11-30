
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./styles/global.css";
import Home from "./routes/_index";
import Chat from "./routes/chat";
import Knowledge from "./routes/knowledge";

createRoot(document.getElementById("root")).render(
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/chat" element={<Chat />} />
                <Route path="/knowledge" element={<Knowledge />} />
            </Routes>
        </BrowserRouter>
);
