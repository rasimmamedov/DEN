'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, CheckCircle, ArrowRight, Camera, Weight, AlertCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth';

// ─── Inline map component ─────────────────────────────────────
function OnboardingMap({ position, setPosition }: { position: [number, number]; setPosition: (pos: [number, number]) => void }) {
  const mapInstanceRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;

    const initMap = async () => {
      const L = await import('leaflet');
      if (!containerRef.current) return;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const newMap = L.map(containerRef.current).setView(position, 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(newMap);

      const defaultIcon = L.icon({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
      });

      const marker = L.marker(position, { draggable: true, icon: defaultIcon }).addTo(newMap);
      marker.bindPopup('Ваша кухня').openPopup();

      marker.on('dragend', (event: any) => {
        const { lat, lng } = event.target.getLatLng();
        setPosition([lat, lng]);
      });

      newMap.on('click', (e: any) => {
        marker.setLatLng(e.latlng);
        setPosition([e.latlng.lat, e.latlng.lng]);
      });

      mapInstanceRef.current = newMap;
    };

    initMap();

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return <div ref={containerRef} className="w-full h-64 rounded-lg border border-gray-200" />;
}

// ─── Zone card component ───────────────────────────────────────
interface StorageZone {
  id: number;
  name: string;
  color: string;
  border_color: string;
  camera_id?: string;
  scale_id?: string;
  last_weight?: number;
  last_item_count?: number;
  last_sync_at?: string;
}

function ZoneCard({ zone }: { zone: StorageZone }) {
  return (
    <div
      className="rounded-xl border-[3px] p-6 flex flex-col items-center justify-center min-h-[220px] transition-all hover:shadow-lg"
      style={{
        borderColor: zone.border_color,
        backgroundColor: zone.color,
      }}
    >
      <span
        className="text-xl font-bold mb-3"
        style={{ color: zone.border_color }}
      >
        {zone.name}
      </span>

      {/* Future: camera/scale status indicators */}
      <div className="flex gap-3 mt-2">
        <div className="flex items-center gap-1 text-xs text-gray-400">
          <Camera className="w-3.5 h-3.5" />
          <span>{zone.camera_id ? 'Подключена' : 'Нет камеры'}</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-gray-400">
          <Weight className="w-3.5 h-3.5" />
          <span>{zone.scale_id ? `${zone.last_weight ?? 0} кг` : 'Нет весов'}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Toast notification ────────────────────────────────────────
function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-5 py-3 rounded-lg shadow-lg text-sm font-medium transition-all ${
      type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
    }`}>
      {type === 'success' ? <CheckCircle className="w-5 h-5 text-green-500" /> : <AlertCircle className="w-5 h-5 text-red-500" />}
      {message}
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────
export default function OnboardingPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  // Form state
  const [location, setLocation] = useState<[number, number]>([51.1694, 71.4491]);
  const [address, setAddress] = useState('г. Астана, ул. Кенесары, 40');
  const [activityType, setActivityType] = useState('');
  const [selectedCuisines, setSelectedCuisines] = useState<Set<string>>(new Set());

  // Config from API
  const [cuisineOptions, setCuisineOptions] = useState<string[]>([]);
  const [activityTypes, setActivityTypes] = useState<{ value: string; label: string }[]>([]);

  // Zones state
  const [zones, setZones] = useState<StorageZone[]>([]);
  const [zonesLoaded, setZonesLoaded] = useState(false);

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Ref for scrolling to zones
  const zonesRef = useRef<HTMLDivElement>(null);

  // Fetch config on mount
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetch('/api/config/onboarding');
        if (res.ok) {
          const data = await res.json();
          setCuisineOptions(data.cuisineOptions || []);
          setActivityTypes(data.activityTypes || []);
        }
      } catch {}
    };
    fetchConfig();
  }, []);

  // Check if zones already exist (e.g. user revisiting onboarding)
  useEffect(() => {
    const checkExistingZones = async () => {
      try {
        const res = await fetch('/api/storage-zones', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data.length > 0) {
            setZones(data);
            setZonesLoaded(true);
          }
        }
      } catch {}
    };
    checkExistingZones();
  }, []);

  const toggleCuisine = (cuisine: string) => {
    const updated = new Set(selectedCuisines);
    if (updated.has(cuisine)) {
      updated.delete(cuisine);
    } else {
      updated.add(cuisine);
    }
    setSelectedCuisines(updated);
  };

  // ── Step 1: Save kitchen data and generate zones ──
  const handleGenerateZones = async () => {
    // Validation
    if (!address.trim()) {
      setToast({ message: 'Укажите адрес кухни', type: 'error' });
      return;
    }
    if (!activityType) {
      setToast({ message: 'Заполните адрес и тип деятельности', type: 'error' });
      return;
    }

    setIsLoading(true);
    try {
      // Save kitchen data
      const kitchenData = {
        address,
        activityType,
        cuisines: Array.from(selectedCuisines),
        location: { latitude: location[0], longitude: location[1] },
      };

      await fetch('/api/kitchen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(kitchenData),
      });

      // Generate storage zones
      const zonesRes = await fetch('/api/storage-zones/generate', {
        method: 'POST',
        credentials: 'include',
      });

      if (zonesRes.ok) {
        const data = await zonesRes.json();
        setZones(data.zones);
        setZonesLoaded(true);
        setToast({
          message: `Обнаружено ${data.zones.length} зон по планограмме. Зоны размечены.`,
          type: 'success',
        });

        // Scroll to zones after a short delay
        setTimeout(() => {
          zonesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 300);
      } else {
        const err = await zonesRes.json();
        setToast({ message: err.error || 'Ошибка при генерации зон', type: 'error' });
      }
    } catch (error) {
      console.error('Error:', error);
      setToast({ message: 'Ошибка соединения с сервером', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  // ── Step 2: Complete onboarding ──
  const handleCompleteOnboarding = async () => {
    setIsCompleting(true);
    try {
      await fetch('/api/auth/onboarding-complete', {
        method: 'PATCH',
        credentials: 'include',
      });
      await refreshUser();
      router.push('/recipes');
    } catch (error) {
      console.error('Error:', error);
      setToast({ message: 'Ошибка при завершении онбординга', type: 'error' });
    } finally {
      setIsCompleting(false);
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto">
      {/* Toast */}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Онбординг кухни</h1>
        <p className="text-gray-500">Настройте кухню и определите зоны хранения</p>
      </div>

      <div className="space-y-6">
        {/* Address */}
        <div>
          <label className="block text-sm font-semibold text-gray-900 mb-2">
            Адрес кухни <span className="text-blue-500 font-normal">— кликните на карту для выбора</span>
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            placeholder="Введите адрес"
          />
        </div>

        {/* Map */}
        <OnboardingMap position={location} setPosition={setLocation} />

        {/* Activity Type */}
        <div>
          <label className="block text-sm font-semibold text-gray-900 mb-2">Тип деятельности</label>
          <select
            value={activityType}
            onChange={(e) => setActivityType(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
          >
            {activityTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </div>

        {/* Cuisine Selection */}
        <div>
          <label className="block text-sm font-semibold text-gray-900 mb-3">Какие блюда готовите?</label>
          <div className="flex flex-wrap gap-2">
            {cuisineOptions.map((cuisine) => (
              <button
                key={cuisine}
                onClick={() => toggleCuisine(cuisine)}
                className={`px-4 py-2 rounded-full text-sm font-medium border transition-all ${
                  selectedCuisines.has(cuisine)
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'
                }`}
              >
                {cuisine}
              </button>
            ))}
          </div>
        </div>

        {/* Generate Zones Button */}
        {!zonesLoaded && (
          <button
            onClick={handleGenerateZones}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition-colors font-medium text-base"
          >
            <Upload className="w-5 h-5" />
            {isLoading ? 'Загрузка...' : 'Загрузить планограмму и определить зоны'}
          </button>
        )}

        {/* ── Storage Zones Section ── */}
        {zonesLoaded && zones.length > 0 && (
          <div ref={zonesRef} className="mt-8 space-y-6">
            {/* Zones header */}
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <CheckCircle className="w-4 h-4 text-green-500" />
              <span>{zones.length} зон определено по планограмме.</span>
            </div>

            {/* Zones grid — 2 on top, 3 on bottom (like the example) */}
            <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100">
              {/* Top row — 2 large zones */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                {zones.slice(0, 2).map((zone) => (
                  <ZoneCard key={zone.id} zone={zone} />
                ))}
              </div>

              {/* Bottom row — 3 zones */}
              <div className="grid grid-cols-3 gap-4">
                {zones.slice(2, 5).map((zone) => (
                  <ZoneCard key={zone.id} zone={zone} />
                ))}
              </div>

              {/* Extra zones if more than 5 */}
              {zones.length > 5 && (
                <div className="grid grid-cols-3 gap-4 mt-4">
                  {zones.slice(5).map((zone) => (
                    <ZoneCard key={zone.id} zone={zone} />
                  ))}
                </div>
              )}
            </div>

            {/* Info about future camera/scale integration */}
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex gap-3">
              <div className="flex-shrink-0 mt-0.5">
                <Camera className="w-5 h-5 text-blue-500" />
              </div>
              <div className="text-sm text-blue-700">
                <p className="font-medium mb-1">Камеры и весы</p>
                <p className="text-blue-600">
                  К каждой зоне можно подключить камеру с весами для автоматического отслеживания остатков продуктов.
                  Настройка оборудования доступна в разделе «Склад и остатки».
                </p>
              </div>
            </div>

            {/* Complete Onboarding Button */}
            <button
              onClick={handleCompleteOnboarding}
              disabled={isCompleting}
              className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 transition-colors font-medium text-base"
            >
              {isCompleting ? (
                'Завершение...'
              ) : (
                <>
                  Перейти к рецептам
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
