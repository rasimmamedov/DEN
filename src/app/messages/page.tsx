'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Send,
  ArrowLeft,
  Search,
  Paperclip,
  Image as ImageIcon,
  Mic,
  MapPin,
  FileText,
  X,
  Square,
  Download,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';

/* ───── Types ───── */

interface Contact {
  id: number;
  name: string;
  role: string;
  company_name?: string;
  last_message: string;
  last_message_at: string;
  unread_count: number;
  avatar_letter: string;
}

interface Message {
  id: number;
  sender_id: number;
  receiver_id: number;
  text: string;
  created_at: string;
  is_mine: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Владелец',
  chef: 'Шеф-повар',
  cook: 'Повар',
  supplier: 'Поставщик',
  courier: 'Курьер',
};

/* ───── Rich message renderer ───── */

function RichMessageContent({ text, isMine }: { text: string; isMine: boolean }) {
  // [IMAGE]...[/IMAGE]
  const imageMatch = text.match(/\[IMAGE\]([\s\S]*?)\[\/IMAGE\]/);
  if (imageMatch) {
    return (
      <a href={imageMatch[1]} target="_blank" rel="noopener noreferrer" className="block">
        <img
          src={imageMatch[1]}
          alt="Фото"
          className="max-w-full max-h-60 rounded-lg cursor-pointer"
        />
      </a>
    );
  }

  // [VIDEO]...[/VIDEO]
  const videoMatch = text.match(/\[VIDEO\]([\s\S]*?)\[\/VIDEO\]/);
  if (videoMatch) {
    return (
      <video controls className="max-w-full max-h-60 rounded-lg">
        <source src={videoMatch[1]} />
      </video>
    );
  }

  // [AUDIO]...[/AUDIO]
  const audioMatch = text.match(/\[AUDIO\]([\s\S]*?)\[\/AUDIO\]/);
  if (audioMatch) {
    return (
      <div className="flex items-center gap-2">
        <Mic className={`w-4 h-4 shrink-0 ${isMine ? 'text-blue-200' : 'text-blue-500'}`} />
        <audio controls className="h-8 max-w-[220px]">
          <source src={audioMatch[1]} />
        </audio>
      </div>
    );
  }

  // [FILE:name]...[/FILE]
  const fileMatch = text.match(/\[FILE:(.*?)\]([\s\S]*?)\[\/FILE\]/);
  if (fileMatch) {
    const fileName = fileMatch[1];
    const dataUrl = fileMatch[2];
    return (
      <div className="flex items-center gap-2">
        <FileText className={`w-5 h-5 shrink-0 ${isMine ? 'text-blue-200' : 'text-blue-500'}`} />
        <span className="text-sm truncate max-w-[140px]">{fileName}</span>
        <a
          href={dataUrl}
          download={fileName}
          onClick={(e) => e.stopPropagation()}
          className={`p-1 rounded-md transition-colors ${isMine ? 'hover:bg-blue-500' : 'hover:bg-gray-100'}`}
        >
          <Download className="w-4 h-4" />
        </a>
      </div>
    );
  }

  // [LOCATION]lat,lng[/LOCATION]
  const locMatch = text.match(/\[LOCATION\]([\d.-]+),([\d.-]+)\[\/LOCATION\]/);
  if (locMatch) {
    const lat = locMatch[1];
    const lng = locMatch[2];
    const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    return (
      <div>
        <div className="flex items-center gap-1.5 mb-1">
          <MapPin className={`w-4 h-4 ${isMine ? 'text-blue-200' : 'text-blue-500'}`} />
          <span className="text-sm font-medium">Геолокация</span>
        </div>
        <p className={`text-xs mb-1.5 ${isMine ? 'text-blue-200' : 'text-gray-500'}`}>
          {lat}, {lng}
        </p>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md transition-colors ${
            isMine ? 'bg-blue-500 text-white hover:bg-blue-400' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
          }`}
        >
          <ExternalLink className="w-3 h-3" />
          Открыть в Google Maps
        </a>
      </div>
    );
  }

  // Plain text
  return <p className="text-sm whitespace-pre-wrap break-words">{text}</p>;
}

/* ───── Audio recorder timer ───── */

function formatRecordTime(seconds: number) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

/* ───── Main component ───── */

export default function MessagesPage() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Attachment panel
  const [showAttachPanel, setShowAttachPanel] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  // Audio recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Geolocation
  const [geoLoading, setGeoLoading] = useState(false);

  /* ── Fetch contacts ── */
  useEffect(() => {
    const fetchContacts = async () => {
      try {
        const res = await fetch('/api/messages/contacts');
        if (res.ok) {
          const json = await res.json();
          const list = json.data || json.contacts || json || [];
          setContacts(Array.isArray(list) ? list : []);
        }
      } catch {
        // silent
      } finally {
        setLoadingContacts(false);
      }
    };
    fetchContacts();
  }, []);

  /* ── Fetch messages ── */
  const fetchMessages = useCallback(async () => {
    if (!selectedContact) return;
    try {
      const res = await fetch(`/api/messages?partner_id=${selectedContact.id}`);
      if (res.ok) {
        const json = await res.json();
        const list = json.data || json.messages || json || [];
        setMessages(Array.isArray(list) ? list : []);
      }
    } catch {
      // silent
    } finally {
      setLoadingMessages(false);
    }
  }, [selectedContact]);

  useEffect(() => {
    if (!selectedContact) return;
    setLoadingMessages(true);
    fetchMessages();
    intervalRef.current = setInterval(fetchMessages, 5000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [selectedContact, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  /* ── Contact selection ── */
  const selectContact = (contact: Contact) => {
    setSelectedContact(contact);
    setMobileShowChat(true);
    setMessages([]);
    setShowAttachPanel(false);
    discardRecording();
  };

  const goBackToList = () => {
    setMobileShowChat(false);
  };

  /* ── Send message (generic) ── */
  const sendMessageText = async (text: string) => {
    if (!text.trim() || !selectedContact || sending) return;
    setSending(true);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiver_id: selectedContact.id, text }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          data.message || {
            id: Date.now(),
            sender_id: user?.id,
            receiver_id: selectedContact.id,
            text,
            created_at: new Date().toISOString(),
            is_mine: true,
          },
        ]);
      }
    } catch {
      // silent
    } finally {
      setSending(false);
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim()) return;
    const text = newMessage.trim();
    setNewMessage('');
    await sendMessageText(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  /* ── File to base64 helper ── */
  const fileToBase64 = (file: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  /* ── Photo / Video ── */
  const handlePhotoVideoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowAttachPanel(false);
    try {
      const b64 = await fileToBase64(file);
      const isVideo = file.type.startsWith('video/');
      const tag = isVideo ? 'VIDEO' : 'IMAGE';
      await sendMessageText(`[${tag}]${b64}[/${tag}]`);
    } catch {
      // silent
    }
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  /* ── Document ── */
  const handleDocSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowAttachPanel(false);
    try {
      const b64 = await fileToBase64(file);
      await sendMessageText(`[FILE:${file.name}]${b64}[/FILE]`);
    } catch {
      // silent
    }
    if (docInputRef.current) docInputRef.current.value = '';
  };

  /* ── Audio recording ── */
  const startRecording = async () => {
    setShowAttachPanel(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordTime(0);
      recordTimerRef.current = setInterval(() => {
        setRecordTime((prev) => prev + 1);
      }, 1000);
    } catch {
      // permission denied or no mic
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const discardRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordTime(0);
    setIsRecording(false);
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const sendRecording = async () => {
    if (!audioBlob) return;
    try {
      const b64 = await fileToBase64(audioBlob);
      await sendMessageText(`[AUDIO]${b64}[/AUDIO]`);
    } catch {
      // silent
    }
    discardRecording();
  };

  /* ── Geolocation ── */
  const sendGeolocation = () => {
    if (!navigator.geolocation) return;
    setGeoLoading(true);
    setShowAttachPanel(false);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        await sendMessageText(`[LOCATION]${lat},${lng}[/LOCATION]`);
        setGeoLoading(false);
      },
      () => {
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  /* ── Helpers ── */
  const formatTime = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) {
      return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    }
    return (
      d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) +
      ' ' +
      d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    );
  };

  const filteredContacts = searchQuery
    ? contacts.filter((c) => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : contacts;

  /* ───── Render ───── */

  if (!(user?.role === 'owner' || user?.role === 'chef')) {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Нет доступа.</p>
      </div>
    );
  }

  return (
    <div className="-m-6 lg:-m-8 flex h-[calc(100vh-80px)] lg:h-[calc(100vh-0px)]">
      {/* ══════ Contact list ══════ */}
      <div
        className={`w-full md:w-80 lg:w-96 bg-white border-r border-gray-200 flex flex-col shrink-0 ${
          mobileShowChat ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-900 mb-3">Сообщения</h1>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск..."
              className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loadingContacts ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="text-center py-12">
              <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-400 text-sm">Нет контактов</p>
            </div>
          ) : (
            filteredContacts.map((contact) => (
              <div
                key={contact.id}
                onClick={() => selectContact(contact)}
                className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-gray-50 ${
                  selectedContact?.id === contact.id ? 'bg-blue-50' : 'hover:bg-gray-50'
                }`}
              >
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-sm shrink-0">
                  {contact.avatar_letter || contact.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="truncate">
                      <span className="text-sm font-semibold text-gray-900">{contact.name}</span>
                      {contact.company_name && (
                        <span className="ml-1.5 text-[11px] font-medium text-blue-600">
                          ({contact.company_name})
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-gray-400 shrink-0 ml-2">
                      {formatTime(contact.last_message_at)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-0.5">
                    <p className="text-xs text-gray-500 truncate">
                      {contact.last_message || ROLE_LABELS[contact.role] || contact.role}
                    </p>
                    {contact.unread_count > 0 && (
                      <span className="ml-2 w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                        {contact.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ══════ Chat area ══════ */}
      <div
        className={`flex-1 flex flex-col bg-gray-50 ${
          !mobileShowChat ? 'hidden md:flex' : 'flex'
        }`}
      >
        {!selectedContact ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageSquare className="w-16 h-16 text-gray-200 mx-auto mb-3" />
              <p className="text-gray-400 font-medium">Выберите контакт для начала переписки</p>
            </div>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 shrink-0">
              <button
                onClick={goBackToList}
                className="md:hidden p-1 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-sm">
                {selectedContact.avatar_letter || selectedContact.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {selectedContact.name}
                  {selectedContact.company_name && (
                    <span className="ml-1.5 text-xs font-medium text-blue-600">
                      — {selectedContact.company_name}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-gray-400">
                  {ROLE_LABELS[selectedContact.role] || selectedContact.role}
                </p>
              </div>
            </div>

            {/* ── Messages list ── */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {loadingMessages ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-400 text-sm">Нет сообщений. Начните переписку!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.is_mine || msg.sender_id === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && (
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-xs mr-2 mt-1 shrink-0">
                          {selectedContact?.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div
                        className={`max-w-[75%] px-4 py-2.5 rounded-2xl ${
                          isMine
                            ? 'bg-blue-600 text-white rounded-br-md'
                            : 'bg-white text-gray-900 border border-gray-200 rounded-bl-md'
                        }`}
                      >
                        <p
                          className={`text-[11px] font-semibold mb-0.5 ${
                            isMine ? 'text-blue-200' : 'text-blue-600'
                          }`}
                        >
                          {isMine ? 'Вы' : selectedContact?.name}
                        </p>
                        <RichMessageContent text={msg.text} isMine={isMine} />
                        <p
                          className={`text-[10px] mt-1 ${
                            isMine ? 'text-blue-200' : 'text-gray-400'
                          }`}
                        >
                          {formatTime(msg.created_at)}
                        </p>
                      </div>
                      {isMine && (
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center text-green-600 font-bold text-xs ml-2 mt-1 shrink-0">
                          {user?.name?.charAt(0).toUpperCase() || 'Я'}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* ── Input area ── */}
            <div className="bg-white border-t border-gray-200 shrink-0 relative">
              {/* Hidden file inputs */}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={handlePhotoVideoSelect}
              />
              <input
                ref={docInputRef}
                type="file"
                className="hidden"
                onChange={handleDocSelect}
              />

              {/* Attachment panel */}
              {showAttachPanel && !isRecording && !audioBlob && (
                <div className="absolute bottom-full left-0 right-0 bg-white border-t border-gray-200 px-4 py-3 animate-in slide-in-from-bottom-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Вложения
                    </span>
                    <button
                      onClick={() => setShowAttachPanel(false)}
                      className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <X className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      onClick={() => photoInputRef.current?.click()}
                      className="flex flex-col items-center gap-1.5 p-3 rounded-xl hover:bg-blue-50 transition-colors"
                    >
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] text-gray-600 font-medium">Фото/Видео</span>
                    </button>
                    <button
                      onClick={startRecording}
                      className="flex flex-col items-center gap-1.5 p-3 rounded-xl hover:bg-red-50 transition-colors"
                    >
                      <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center text-red-600">
                        <Mic className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] text-gray-600 font-medium">Аудио</span>
                    </button>
                    <button
                      onClick={sendGeolocation}
                      disabled={geoLoading}
                      className="flex flex-col items-center gap-1.5 p-3 rounded-xl hover:bg-green-50 transition-colors disabled:opacity-50"
                    >
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                        <MapPin className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] text-gray-600 font-medium">
                        {geoLoading ? 'Поиск...' : 'Геолокация'}
                      </span>
                    </button>
                    <button
                      onClick={() => docInputRef.current?.click()}
                      className="flex flex-col items-center gap-1.5 p-3 rounded-xl hover:bg-amber-50 transition-colors"
                    >
                      <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center text-amber-600">
                        <FileText className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] text-gray-600 font-medium">Документ</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Audio recording bar */}
              {isRecording && (
                <div className="absolute bottom-full left-0 right-0 bg-white border-t border-gray-200 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                      <span className="text-sm font-semibold text-red-600">
                        Запись {formatRecordTime(recordTime)}
                      </span>
                    </div>
                    <button
                      onClick={stopRecording}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Стоп
                    </button>
                  </div>
                </div>
              )}

              {/* Audio preview bar */}
              {audioBlob && !isRecording && (
                <div className="absolute bottom-full left-0 right-0 bg-white border-t border-gray-200 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <audio controls src={audioUrl || undefined} className="h-8 flex-1" />
                    <button
                      onClick={sendRecording}
                      disabled={sending}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:bg-blue-300 transition-colors"
                    >
                      Отправить
                    </button>
                    <button
                      onClick={discardRecording}
                      className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              )}

              {/* Main input row */}
              <div className="px-4 py-3">
                <div className="flex items-end gap-2">
                  <button
                    onClick={() => setShowAttachPanel((p) => !p)}
                    className={`p-2.5 rounded-xl transition-colors shrink-0 ${
                      showAttachPanel
                        ? 'bg-blue-100 text-blue-600'
                        : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'
                    }`}
                  >
                    <Paperclip className="w-5 h-5" />
                  </button>
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setShowAttachPanel(false)}
                    placeholder="Написать сообщение..."
                    rows={1}
                    className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent max-h-24"
                  />
                  <button
                    onClick={handleSend}
                    disabled={!newMessage.trim() || sending}
                    className="p-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-blue-300 transition-colors shrink-0"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Click-outside to close attach panel */}
      {showAttachPanel && (
        <div
          className="fixed inset-0 z-[-1]"
          onClick={() => setShowAttachPanel(false)}
        />
      )}
    </div>
  );
}
