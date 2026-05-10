import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import SessionList from "./pages/SessionList";
import SessionDetail from "./pages/SessionDetail";
import Comparison from "./pages/Comparison";
import Export from "./pages/Export";
import AccountManagement from "./pages/AccountManagement";
import ContentManagement from "./pages/ContentManagement";
import NotFound from "./pages/NotFound";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleProtectedRoute from "./components/RoleProtectedRoute";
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
            <RoleProtectedRoute allowedRoles={["Super Admin", "IT Admin"]}>
              <Layout><AccountManagement /></Layout>
            </RoleProtectedRoute>
          </ProtectedRoute>
        } />
        <Route path="/content" element={
          <ProtectedRoute>
            <RoleProtectedRoute allowedRoles={["Super Admin", "IT Admin"]}>
              <Layout><ContentManagement /></Layout>
            </RoleProtectedRoute>
          </ProtectedRoute>
        } />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;