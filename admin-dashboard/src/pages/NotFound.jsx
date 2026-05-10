import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white border border-[#E0E4E8] rounded-xl p-10 max-w-md text-center shadow-sm">
        <div className="text-6xl font-bold text-[#E0E4E8] mb-4">404</div>
        <h2 className="text-xl font-semibold text-[#2A2B30] mb-2">
          Page not found
        </h2>
        <p className="text-sm text-[#6B7280] mb-6">
          The page you're looking for doesn't exist or you don't have permission to access it.
        </p>
        <Button onClick={() => navigate("/sessions")}>
          Go to Sessions
        </Button>
      </div>
    </div>
  );
}