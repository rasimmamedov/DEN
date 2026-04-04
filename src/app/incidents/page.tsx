'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, MessageSquare, X, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface Incident {
  id: string;
  title: string;
  severity: string;
  status: string;
  date: string;
  number?: string;
  type?: string;
  description?: string;
  solution?: string;
  timeline?: { time: string; text?: string; description?: string }[];
  ai_cause?: string;
  ai_recommendation?: string;
  ai_policy?: string;
  ai_data?: string;
}

interface TimelineEntry {
  time: string;
  description: string;
}

function getSeverityColor(severity: string) {
  switch (severity) {
    case 'Критический': return 'text-red-500 bg-red-50';
    case 'Высокий': return 'text-red-600 bg-red-50';
    case 'Средний': return 'text-amber-600 bg-amber-50';
    case 'Низкий': return 'text-gray-500 bg-gray-50';
    default: return 'text-gray-600 bg-gray-50';
  }
}

function getSeverityIcon(severity: string) {
  if (severity === 'Критический' || severity === 'Высокий') {
    return <AlertTriangle className="w-5 h-5 text-red-400" />;
  }
  return <MessageSquare className="w-5 h-5 text-gray-400" />;
}

function getIncidentIcon(type?: string) {
  if (type === 'quality' || type === 'Качество') {
    return <AlertTriangle className="w-6 h-6 text-red-500" />;
  }
  return <MessageSquare className="w-6 h-6 text-blue-500" />;
}

function formatDate(dateStr: string) {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const day = date.getDate();
    const months = ['янв.', 'февр.', 'март', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'];
    const month = months[date.getMonth()];
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${day} ${month}, ${hours}:${minutes}`;
  } catch {
    return dateStr;
  }
}


export default function IncidentsPage() {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  useEffect(() => {
    fetchIncidents();
  }, []);

  const fetchIncidents = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/incidents');
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map((inc: any) => ({
          id: String(inc.id),
          title: inc.title || inc.name || '',
          severity: inc.severity || inc.priority || '',
          status: inc.status || '',
          date: inc.date || inc.created_at || '',
          number: inc.order_number || inc.number || (inc.id ? `#${1230 + inc.id}` : ''),
          type: inc.type || '',
          description: inc.description || '',
          timeline: Array.isArray(inc.timeline) ? inc.timeline : [],
          ai_cause: inc.ai_cause || '',
          ai_recommendation: inc.ai_recommendation || '',
          ai_policy: inc.ai_policy || '',
          ai_data: inc.ai_data || '',
        }));
        setIncidents(mapped);
      }
    } catch (error) {
      console.error('Failed to fetch incidents:', error);
    } finally {
      setLoading(false);
    }
  };

  if (user?.role === 'supplier' || user?.role === 'courier') {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Нет доступа.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Main content */}
      <div className={`flex-1 overflow-auto p-6 md:p-8 transition-all ${selectedIncident ? 'pr-96' : ''}`}>
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Инциденты и фидбек</h1>
          <p className="text-gray-500 mt-1">Журнал инцидентов с ИИ-анализом</p>
        </div>

        <div className={`space-y-3 ${selectedIncident ? 'max-w-2xl' : 'max-w-2xl'}`}>
          {incidents.map((incident) => (
            <div
              key={incident.id}
              onClick={() => setSelectedIncident(incident)}
              className={`bg-white rounded-xl border cursor-pointer transition-all ${
                selectedIncident?.id === incident.id
                  ? 'border-blue-400 shadow-md'
                  : 'border-gray-200 hover:shadow-md hover:border-gray-300'
              }`}
            >
              <div className="p-4 flex items-start gap-4">
                {/* Icon */}
                <div className="flex-shrink-0 mt-1">
                  {getIncidentIcon(incident.type)}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-900 mb-2">{incident.title}</h3>
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${getSeverityColor(incident.severity)}`}>
                      {incident.severity}
                    </span>
                    {incident.number && (
                      <span className="px-2.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">
                        {incident.number}
                      </span>
                    )}
                    <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-700">
                      {incident.status}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">{formatDate(incident.date)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Side panel */}
      {selectedIncident && (
        <div className="fixed right-0 top-0 h-screen w-96 bg-white border-l border-gray-200 overflow-y-auto shadow-lg">
          {/* Close button */}
          <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex justify-between items-center">
            <h2 className="font-semibold text-gray-900">Детали инцидента</h2>
            <button
              onClick={() => setSelectedIncident(null)}
              className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Left column content - Title, Description, Badges */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">{selectedIncident.title}</h3>
              <p className="text-sm text-gray-600 mb-4">{selectedIncident.description}</p>

              {/* Badges */}
              <div className="flex gap-2 mb-6">
                {selectedIncident.number && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                    {selectedIncident.number}
                  </span>
                )}
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                  {selectedIncident.status}
                </span>
              </div>
            </div>

            {/* Timeline section */}
            <div>
              <h4 className="text-xs font-bold text-gray-900 tracking-wide mb-4 uppercase">Хронология</h4>
              <div className="space-y-3">
                {selectedIncident.timeline?.map((entry, idx) => (
                  <div key={idx} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                      {idx < (selectedIncident.timeline?.length || 0) - 1 && (
                        <div className="w-0.5 h-8 bg-gray-200 mt-2"></div>
                      )}
                    </div>
                    <div className="pb-3">
                      <p className="text-xs font-semibold text-gray-900">{entry.time}</p>
                      <p className="text-xs text-gray-600 mt-1">{entry.text || entry.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Solution */}
            <div className="bg-gray-50 rounded-lg p-3 border-l-4 border-blue-500">
              <p className="text-xs font-semibold text-gray-900 mb-1">✓ Решение</p>
              <p className="text-xs text-gray-700">Замена блюда</p>
            </div>

            {/* AI Assistant section */}
            <div className="space-y-4 pt-4 border-t border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <h4 className="text-sm font-bold text-gray-900">ИИ-помощник</h4>
              </div>

              {/* Reason section */}
              <div>
                <h5 className="text-xs font-bold text-gray-900 tracking-wide mb-2 uppercase">Причина</h5>
                <p className="text-xs text-gray-700 leading-relaxed">{selectedIncident.ai_cause}</p>
              </div>

              {/* Recommendation section */}
              <div>
                <h5 className="text-xs font-bold text-gray-900 tracking-wide mb-2 uppercase bg-gradient-to-r from-red-50 to-pink-50 p-2 rounded">
                  Рекомендация
                </h5>
                <p className="text-xs text-gray-700 leading-relaxed bg-gradient-to-r from-red-50 to-pink-50 p-3 rounded">
                  {selectedIncident.ai_recommendation}
                </p>
              </div>

              {/* Policy section */}
              <div>
                <h5 className="text-xs font-bold text-gray-900 tracking-wide mb-2 uppercase">Политика</h5>
                <p className="text-xs text-gray-700 leading-relaxed bg-gray-100 p-3 rounded">
                  {selectedIncident.ai_policy}
                </p>
              </div>

              {/* Data section */}
              <div>
                <h5 className="text-xs font-bold text-gray-900 tracking-wide mb-2 uppercase">Данные</h5>
                <p className="text-xs text-gray-700 leading-relaxed bg-green-50 p-3 rounded">
                  {selectedIncident.ai_data}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
