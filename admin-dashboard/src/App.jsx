import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import SessionList from "./pages/SessionList";
import SessionDetail from "./pages/SessionDetail";
import Comparison from "./pages/Comparison";
import Export from "./pages/Export";
import AccountManagement from "./pages/AccountManagement";
import ContentManagement from "./pages/ContentManagement";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/sessions" element={
          <ProtectedRoute>
            <Layout><SessionList /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/sessions/:id" element={
          <ProtectedRoute>
            <Layout><SessionDetail /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/comparison" element={
          <ProtectedRoute>
            <Layout><Comparison /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/export" element={
          <ProtectedRoute>
            <Layout><Export /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/accounts" element={
          <ProtectedRoute>
            <Layout><AccountManagement /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/content" element={
          <ProtectedRoute>
            <Layout><ContentManagement /></Layout>
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
  );
}

export default App;