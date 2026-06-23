import { useState, useEffect } from "react";
import { Upload, Archive, Edit } from "lucide-react";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  addDoc,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db } from "../firebase";
import { storage } from "../firebase";
import { useTheme } from "../context/ThemeContext";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { Alert } from "../components/Alert";

const themes = [
  { id: "default", name: "EyeTract Blue/Teal", primary: "#2E9E8F", secondary: "#42B4E6" },
  { id: "coral", name: "Coral Sunset", primary: "#FF6B6B", secondary: "#FFA07A" },
  { id: "purple", name: "Royal Purple", primary: "#9B59B6", secondary: "#BB8FCE" },
];

export default function ContentManagement() {
  const [materials, setMaterials] = useState([]);
  const [logoPreview, setLogoPreview] = useState(null);
  const [selectedTheme, setSelectedTheme] = useState("default");
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const { setTheme, themeMap, setLogo } = useTheme();
  const ITEMS_PER_PAGE = 8;

  const fetchMaterials = async () => {
    setFetchLoading(true);
    try {
      const snapshot = await getDocs(collection(db, "adMaterials"));

      setMaterials(
        snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }))
      );

      setCurrentPage(1);
    } catch (err) {
      setError("Failed to load materials.");
    } finally {
      setFetchLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const snapshot = await getDocs(collection(db, "settings"));
      snapshot.docs.forEach((d) => {
        const data = d.data();
        if (data.theme) setSelectedTheme(data.theme);
        if (data.logo) setLogoPreview(data.logo);
      });
    } catch (err) {
      console.error("Failed to load settings:", err);
    }
  };

  useEffect(() => {
    fetchMaterials();
    fetchSettings();
  }, []);

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Only JPEG and PNG files are accepted.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX = 128;
        const ratio = Math.min(MAX / img.width, MAX / img.height);
        canvas.width = img.width * ratio;
        canvas.height = img.height * ratio;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/png", 0.8);
        setLogoPreview(compressed);
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  };

  const saveBranding = async () => {
    setLoading(true);
    setError("");
    try {
      await setDoc(doc(db, "settings", "branding"), {
        theme: selectedTheme,
        logo: logoPreview || null,
        updatedAt: new Date().toISOString(),
      });

      if (themeMap[selectedTheme]) {
        setTheme(themeMap[selectedTheme]);
      }

      setLogo(logoPreview || null);

      setSuccess("Branding settings saved successfully!");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError("Failed to save branding settings.");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadMaterial = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Only JPEG and PNG files are accepted (720×1280 to 1080×1920).");
      return;
    }
    try {
      setLoading(true);

      // 1. Upload image to Firebase Storage under ads/
      const storageRef = ref(storage, `ads/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);

      // 2. Get the download URL
      const downloadUrl = await getDownloadURL(storageRef);

      // 3. Save to Firestore WITH the downloadUrl
      await addDoc(collection(db, "adMaterials"), {
        name: file.name,
        dateUploaded: new Date().toISOString().split("T")[0],
        status: "Active",
        downloadUrl: downloadUrl,
      });

      setSuccess("Material uploaded successfully!");
      setTimeout(() => setSuccess(""), 3000);
      fetchMaterials();
    } catch (err) {
      setError("Failed to upload material.");
    } finally {
      setLoading(false);
    }
  };

  const toggleArchive = async (material) => {
    const newStatus = material.status === "Active" ? "Archived" : "Active";
    try {
      await updateDoc(doc(db, "adMaterials", material.id), { status: newStatus });
      setMaterials(materials.map((m) =>
        m.id === material.id ? { ...m, status: newStatus } : m
      ));
    } catch (err) {
      setError("Failed to update material status.");
    }
  };

  const handleRename = async (material) => {
    if (!renameValue.trim()) {
      setError("Material name cannot be empty.");
      setTimeout(() => setError(""), 3000);
      return;
    }
    if (renameValue.trim() === material.name) {
      setRenamingId(null);
      setRenameValue("");
      return;
    }
    try {
      await updateDoc(doc(db, "adMaterials", material.id), { name: renameValue.trim() });
      setMaterials(materials.map((m) =>
        m.id === material.id ? { ...m, name: renameValue.trim() } : m
      ));
      setRenamingId(null);
      setRenameValue("");
      setSuccess("Material renamed successfully!");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError("Failed to rename material. Please try again.");
    }
  };

  const totalPages = Math.ceil(materials.length / ITEMS_PER_PAGE);

  const paginatedMaterials = materials.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#2A2B30] mb-1">Content Management</h1>
        <p className="text-[#6B7280]">
          Update system-wide visual settings and advertisement content
        </p>
      </div>

      {error && <Alert type="error">{error}</Alert>}
      {success && <Alert type="success">{success}</Alert>}

      {/* Branding & Theme */}
      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6 mb-6 mt-4">
        <h2 className="text-lg font-semibold text-[#2A2B30] mb-4">Branding & Theme</h2>
        <div className="grid grid-cols-2 gap-6">

          {/* Logo Upload */}
          <div>
            <label className="block text-sm font-medium text-[#2A2B30] mb-2">Logo Upload</label>
            <div className="border-2 border-dashed border-[#E0E4E8] rounded-lg p-6 text-center hover:border-[#2E9E8F] transition-colors">
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleLogoUpload}
                className="hidden"
                id="logo-upload"
              />
              <label htmlFor="logo-upload" className="cursor-pointer">
                {logoPreview ? (
                  <div>
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="max-h-24 mx-auto mb-2"
                    />
                    <p className="text-sm text-[#6B7280]">Click to change</p>
                  </div>
                ) : (
                  <>
                    <Upload className="w-8 h-8 mx-auto mb-2 text-[#6B7280]" />
                    <p className="text-sm text-[#6B7280]">Click to upload (JPEG/PNG)</p>
                  </>
                )}
              </label>
            </div>
          </div>

          {/* Theme Selector */}
          <div>
            <label className="block text-sm font-medium text-[#2A2B30] mb-2">
              Theme / Color Scheme
            </label>
            <div className="space-y-3">
              {themes.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => setSelectedTheme(theme.id)}
                  className={`w-full p-3 rounded-lg border-2 text-left flex items-center gap-3 transition-all ${
                    selectedTheme === theme.id
                      ? "border-[#2E9E8F] bg-[#2E9E8F]/5"
                      : "border-[#E0E4E8] hover:border-[#2E9E8F]/50"
                  }`}
                >
                  <div className="flex gap-1">
                    <div
                      className="w-6 h-6 rounded"
                      style={{ backgroundColor: theme.primary }}
                    />
                    <div
                      className="w-6 h-6 rounded"
                      style={{ backgroundColor: theme.secondary }}
                    />
                  </div>
                  <span className="text-sm font-medium text-[#2A2B30]">{theme.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <Alert type="info">
          Changes to logo and theme will appear in the mobile app after the next sync.
        </Alert>

        <div className="mt-4">
          <Button onClick={saveBranding} disabled={loading}>
            {loading ? "Saving..." : "Save Branding Settings"}
          </Button>
        </div>
      </div>

      {/* Advertisement Materials */}
      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[#2A2B30]">Advertisement Materials</h2>
          <div>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={handleUploadMaterial}
              className="hidden"
              id="material-upload"
              key={materials.length}
            />
            <Button onClick={() => document.getElementById("material-upload").click()}>
              <Upload className="w-4 h-4 mr-2" />
              Upload New Material
            </Button>
          </div>
        </div>

        <Alert type="warning">
          Archived materials remain visible to preserve session records. No test data
          is deleted per data integrity requirements.
        </Alert>

        {fetchLoading ? (
          <div className="text-center py-8 text-[#6B7280] text-sm">
            Loading materials...
          </div>
        ) : materials.length === 0 ? (
          <div className="text-center py-8 text-[#6B7280] text-sm">
            No materials yet. Upload your first ad material above.
          </div>
        ) : (
          <>
          <div className="grid grid-cols-4 gap-4 mt-6">
            {paginatedMaterials.map((material) => (
              <div
                key={material.id}
                className={`border border-[#E0E4E8] rounded-lg overflow-hidden ${
                  material.status === "Archived" ? "opacity-60" : ""
                }`}
              >
                <div className="aspect-video bg-[#F4F6F8] flex items-center justify-center border-b border-[#E0E4E8] relative overflow-hidden">
                  {material.downloadUrl ? (
                    <img src={material.downloadUrl} alt={material.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-4xl">📢</span>
                  )}
                  {material.status === "Archived" && (
                    <div className="absolute inset-0 bg-[#D1D5DB]/40 flex items-center justify-center">
                      <StatusBadge status="Archived" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  {renamingId === material.id ? (
                    <div className="mb-2">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="w-full px-2 py-1 text-xs border border-[#E0E4E8] rounded mb-1 focus:outline-none focus:ring-1 focus:ring-[#42B4E6]"
                        autoFocus
                      />
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleRename(material)}
                          className="flex-1 text-xs py-1 bg-[#2E9E8F] text-white rounded"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setRenamingId(null)}
                          className="flex-1 text-xs py-1 border border-[#E0E4E8] rounded text-[#6B7280]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm font-medium text-[#2A2B30] mb-1 truncate">
                      {material.name}
                    </p>
                  )}
                  <p className="text-xs text-[#6B7280] mb-3">{material.dateUploaded}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setRenamingId(material.id);
                        setRenameValue(material.name);
                      }}
                      className="flex-1 text-xs px-2 py-1.5 rounded border border-[#E0E4E8] text-[#2E9E8F] hover:bg-[#F4F6F8] flex items-center justify-center gap-1"
                    >
                      <Edit className="w-3 h-3" /> Rename
                    </button>
                    <button
                      onClick={() => toggleArchive(material)}
                      className="flex-1 text-xs px-2 py-1.5 rounded border border-[#E0E4E8] text-[#6B7280] hover:bg-[#F4F6F8] flex items-center justify-center gap-1"
                    >
                      <Archive className="w-3 h-3" />
                      {material.status === "Active" ? "Archive" : "Restore"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1 mt-6">
              {/* Previous */}
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-[#E0E4E8] text-sm text-[#6B7280] hover:bg-[#F4F6F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>

              {/* Page Numbers */}
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                if (
                  page === 1 ||
                  page === totalPages ||
                  page === currentPage ||
                  page === currentPage - 1 ||
                  page === currentPage + 1
                ) {
                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        page === currentPage
                          ? "text-white"
                          : "border border-[#E0E4E8] text-[#6B7280] hover:bg-[#F4F6F8]"
                      }`}
                      style={page === currentPage ? { backgroundColor: "#2E9E8F" } : {}}
                    >
                      {page}
                    </button>
                  );
                }

                // Ellipsis
                if (page === currentPage - 2 || page === currentPage + 2) {
                  return (
                    <span key={page} className="px-1 text-[#6B7280] text-sm">
                      ...
                    </span>
                  );
                }

                return null;
              })}

              {/* Next */}
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-[#E0E4E8] text-sm text-[#6B7280] hover:bg-[#F4F6F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
}