import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import SessionList from "./pages/SessionList";
import SessionDetail from "./pages/SessionDetail";
import Comparison from "./pages/Comparison";
import AccountManagement from "./pages/AccountManagement";
import ContentManagement from "./pages/ContentManagement";
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/sessions" element={<ProtectedRoute><SessionList /></ProtectedRoute>} />
        <Route path="/sessions/:id" element={<ProtectedRoute><SessionDetail /></ProtectedRoute>} />
        <Route path="/comparison" element={<ProtectedRoute><Comparison /></ProtectedRoute>} />
        <Route path="/accounts" element={<ProtectedRoute><AccountManagement /></ProtectedRoute>} />
        <Route path="/content" element={<ProtectedRoute><ContentManagement /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;