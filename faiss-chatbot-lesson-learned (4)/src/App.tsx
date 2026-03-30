import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  Plus,
  Search,
  MessageSquare,
  History,
  Star,
  Download,
  Trash2,
  LogOut,
  Menu,
  FileSpreadsheet,
  Check,
  Filter,
  Loader2,
  Database,
  Brain,
  Users
} from 'lucide-react';

// Types
interface Lesson {
  id: number;
  projectName: string;
  discipline: string;
  description: string;
  llType: string;
  prescreening?: string;
  criticalRating: string;
  rootCause: string;
  correctiveAction: string;
  status: string;
  plannedDate?: string;
  actualDate?: string;
  notes?: string;
  createdAt?: string;
}

interface SearchResult {
  id: number;
  similarity: number;
  rank: number;
  lesson: Lesson;
}

interface ChatMessage {
  id: number;
  type: 'user' | 'system';
  content: string;
  results?: SearchResult[];
  timestamp: Date;
}

interface SearchHistoryItem {
  id: number;
  query: string;
  timestamp: Date;
  resultCount: number;
}

// API Base URL
const API_BASE = 'http://localhost:5000/api';

// JESA Theme Colors (used in styling)

// Disciplines
const DISCIPLINES = [
  'All Disciplines',
  'Civil',
  'Mechanical',
  'Electrical',
  'Instrumentation',
  'Process',
  'Piping',
  'Structural',
  'Architectural',
  'Health & Safety',
  'Environmental',
  'Quality',
  'Project Management',
  'General'
];

const CRITICAL_RATINGS = ['All Ratings', 'Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['All Statuses', 'Open', 'In Progress', 'Closed', 'Implemented'];

function App() {
  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<'admin' | 'user' | null>(null);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');

  // Navigation State
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentView, setCurrentView] = useState<'chat' | 'history' | 'favorites' | 'admin-upload' | 'admin-manage' | 'admin-add'>('chat');

  // Data State
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Admin State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [newLesson, setNewLesson] = useState<Partial<Lesson>>({
    projectName: '',
    discipline: 'General',
    description: '',
    llType: 'General',
    criticalRating: 'Medium',
    rootCause: '',
    correctiveAction: '',
    status: 'Open'
  });

  // Filters
  const [filters, setFilters] = useState({
    discipline: 'All Disciplines',
    criticalRating: 'All Ratings',
    status: 'All Statuses'
  });

  // Selected for download
  const [selectedForDownload, setSelectedForDownload] = useState<number[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load lessons on mount
  useEffect(() => {
    if (isAuthenticated) {
      fetchLessons();
    }
  }, [isAuthenticated]);

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Fetch all lessons
  const fetchLessons = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/lessons`);
      const data = await response.json();
      setLessons(data);
    } catch (err) {
      setError('Failed to fetch lessons');
    } finally {
      setLoading(false);
    }
  };

  // Login handler
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginForm.email === 'admin@jesa.com' && loginForm.password === 'admin123') {
      setUserRole('admin');
      setIsAuthenticated(true);
      setLoginError('');
    } else if (loginForm.email === 'user@jesa.com' && loginForm.password === 'user123') {
      setUserRole('user');
      setIsAuthenticated(true);
      setLoginError('');
    } else {
      setLoginError('Invalid credentials. Please try again.');
    }
  };

  // Logout handler
  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserRole(null);
    setChatMessages([]);
    setSearchHistory([]);
    setFavorites([]);
    setCurrentView('chat');
  };

  // Search lessons using FAISS
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now(),
      type: 'user',
      content: searchQuery,
      timestamp: new Date()
    };

    setChatMessages(prev => [...prev, userMessage]);
    setIsSearching(true);

    try {
      const response = await fetch(`${API_BASE}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery, topK: 5 })
      });

      const data = await response.json();

      if (data.results && data.results.length > 0) {
        const systemMessage: ChatMessage = {
          id: Date.now() + 1,
          type: 'system',
          content: `Found ${data.results.length} relevant lessons learned:`,
          results: data.results,
          timestamp: new Date()
        };
        setChatMessages(prev => [...prev, systemMessage]);

        // Add to search history
        const historyItem: SearchHistoryItem = {
          id: Date.now(),
          query: searchQuery,
          timestamp: new Date(),
          resultCount: data.results.length
        };
        setSearchHistory(prev => [historyItem, ...prev].slice(0, 50));
      } else {
        const systemMessage: ChatMessage = {
          id: Date.now() + 1,
          type: 'system',
          content: 'No relevant lessons found. Try different keywords or check your spelling.',
          timestamp: new Date()
        };
        setChatMessages(prev => [...prev, systemMessage]);
      }
    } catch (err) {
      const systemMessage: ChatMessage = {
        id: Date.now() + 1,
        type: 'system',
        content: 'Search service unavailable. Please try again later.',
        timestamp: new Date()
      };
      setChatMessages(prev => [...prev, systemMessage]);
    } finally {
      setIsSearching(false);
      setSearchQuery('');
    }
  };

  // Upload Excel file
  const handleFileUpload = async () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData
      });

      const data = await response.json();
      setSuccessMessage(data.message);
      setSelectedFile(null);
      fetchLessons();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError('Failed to upload file');
      setTimeout(() => setError(''), 3000);
    } finally {
      setLoading(false);
    }
  };

  // Add manual lesson
  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/lessons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLesson)
      });

      const data = await response.json();
      setLessons(prev => [...prev, data]);
      setSuccessMessage('Lesson added successfully');
      setNewLesson({
        projectName: '',
        discipline: 'General',
        description: '',
        llType: 'General',
        criticalRating: 'Medium',
        rootCause: '',
        correctiveAction: '',
        status: 'Open'
      });
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError('Failed to add lesson');
      setTimeout(() => setError(''), 3000);
    } finally {
      setLoading(false);
    }
  };

  // Delete lesson
  const handleDeleteLesson = async (id: number) => {
    if (!confirm('Are you sure you want to delete this lesson?')) return;

    try {
      await fetch(`${API_BASE}/lessons/${id}`, { method: 'DELETE' });
      setLessons(prev => prev.filter(l => l.id !== id));
      setFavorites(prev => prev.filter(fid => fid !== id));
      setSuccessMessage('Lesson deleted successfully');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError('Failed to delete lesson');
      setTimeout(() => setError(''), 3000);
    }
  };

  // Toggle favorite
  const toggleFavorite = (id: number) => {
    setFavorites(prev =>
      prev.includes(id) ? prev.filter(fid => fid !== id) : [...prev, id]
    );
  };

  // Toggle download selection
  const toggleDownloadSelection = (id: number) => {
    setSelectedForDownload(prev =>
      prev.includes(id) ? prev.filter(fid => fid !== id) : [...prev, id]
    );
  };

  // Download selected lessons
  const handleDownload = async () => {
    if (selectedForDownload.length === 0) return;

    try {
      const ids = selectedForDownload.join(',');
      window.open(`${API_BASE}/export?ids=${ids}`, '_blank');
      setSelectedForDownload([]);
    } catch (err) {
      setError('Failed to export lessons');
    }
  };

  // Filter lessons
  const filteredLessons = lessons.filter(lesson => {
    if (filters.discipline !== 'All Disciplines' && lesson.discipline !== filters.discipline) return false;
    if (filters.criticalRating !== 'All Ratings' && lesson.criticalRating !== filters.criticalRating) return false;
    if (filters.status !== 'All Statuses' && lesson.status !== filters.status) return false;
    return true;
  });

  // Get favorite lessons
  const favoriteLessons = lessons.filter(l => favorites.includes(l.id));

  // Login Page
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
        <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-blue-800 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Database className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-slate-800">JESA</h1>
            <p className="text-slate-500 mt-2">Lessons Learned Portal</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
              <input
                type="email"
                value={loginForm.email}
                onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition"
                placeholder="Enter your email"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Password</label>
              <input
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition"
                placeholder="Enter your password"
              />
            </div>
            {loginError && (
              <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg text-sm">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-blue-800 to-blue-600 text-white py-3 rounded-lg font-semibold hover:from-blue-700 hover:to-blue-500 transition-all shadow-lg"
            >
              Sign In
            </button>
          </form>

          <div className="mt-6 p-4 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500 mb-2">Demo Credentials:</p>
            <div className="text-xs text-slate-600 space-y-1">
              <p><strong>Admin:</strong> admin@jesa.com / admin123</p>
              <p><strong>User:</strong> user@jesa.com / user123</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main Application
  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } bg-gradient-to-b from-slate-900 to-slate-800 text-white transition-all duration-300 flex flex-col`}
      >
        {/* Logo */}
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Brain className="w-6 h-6" />
            </div>
            {sidebarOpen && (
              <div>
                <h1 className="font-bold text-lg">JESA</h1>
                <p className="text-xs text-slate-400">LL Portal</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {userRole === 'user' && (
            <>
              <button
                onClick={() => setCurrentView('chat')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  currentView === 'chat'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <MessageSquare className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>Chat Search</span>}
              </button>
              <button
                onClick={() => setCurrentView('history')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  currentView === 'history'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <History className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>Search History</span>}
              </button>
              <button
                onClick={() => setCurrentView('favorites')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  currentView === 'favorites'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Star className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>Favorites</span>}
              </button>
            </>
          )}

          {userRole === 'admin' && (
            <>
              <button
                onClick={() => setCurrentView('chat')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  currentView === 'chat'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <MessageSquare className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>Search</span>}
              </button>
              <button
                onClick={() => setCurrentView('admin-upload')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  currentView === 'admin-upload'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Upload className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>Upload Excel</span>}
              </button>
              <button
                onClick={() => setCurrentView('admin-add')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  currentView === 'admin-add'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Plus className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>Add Lesson</span>}
              </button>
              <button
                onClick={() => setCurrentView('admin-manage')}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                  currentView === 'admin-manage'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Database className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>Manage LL</span>}
              </button>
            </>
          )}
        </nav>

        {/* User Info */}
        <div className="p-4 border-t border-slate-700">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-slate-600 rounded-full flex items-center justify-center flex-shrink-0">
              <Users className="w-5 h-5" />
            </div>
            {sidebarOpen && (
              <div>
                <p className="font-medium text-sm">{userRole === 'admin' ? 'Administrator' : 'User'}</p>
                <p className="text-xs text-slate-400">{userRole === 'admin' ? 'admin@jesa.com' : 'user@jesa.com'}</p>
              </div>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2 text-slate-300 hover:bg-slate-700 rounded-lg transition"
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {sidebarOpen && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="bg-white shadow-sm px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-slate-100 rounded-lg transition"
            >
              <Menu className="w-5 h-5 text-slate-600" />
            </button>
            <h2 className="text-xl font-semibold text-slate-800">
              {currentView === 'chat' && 'FAISS Search'}
              {currentView === 'history' && 'Search History'}
              {currentView === 'favorites' && 'Favorite Lessons'}
              {currentView === 'admin-upload' && 'Upload Excel File'}
              {currentView === 'admin-add' && 'Add New Lesson'}
              {currentView === 'admin-manage' && 'Manage Lessons Learned'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {selectedForDownload.length > 0 && (
              <button
                onClick={handleDownload}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
              >
                <Download className="w-4 h-4" />
                Download ({selectedForDownload.length})
              </button>
            )}
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-6">
          {/* Success/Error Messages */}
          {successMessage && (
            <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2">
              <Check className="w-5 h-5" />
              {successMessage}
            </div>
          )}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {/* Chat View */}
          {currentView === 'chat' && (
            <div className="h-full flex flex-col">
              <div className="flex-1 bg-white rounded-2xl shadow-lg overflow-hidden flex flex-col">
                {/* Chat Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {chatMessages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-center">
                      <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center mb-6">
                        <Brain className="w-12 h-12 text-blue-600" />
                      </div>
                      <h3 className="text-2xl font-bold text-slate-800 mb-2">FAISS-Powered Search</h3>
                      <p className="text-slate-500 max-w-md">
                        Enter any query to find relevant lessons learned. Our AI will search using semantic similarity.
                      </p>
                      <div className="mt-6 flex flex-wrap gap-2 justify-center">
                        {['safety incident', 'equipment failure', 'delay', 'quality issue', 'cost overrun'].map((suggestion) => (
                          <button
                            key={suggestion}
                            onClick={() => setSearchQuery(suggestion)}
                            className="px-4 py-2 bg-slate-100 text-slate-700 rounded-full hover:bg-slate-200 transition text-sm"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {chatMessages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-2xl px-5 py-3 rounded-2xl ${
                          message.type === 'user'
                            ? 'bg-blue-600 text-white rounded-br-md'
                            : 'bg-slate-100 text-slate-800 rounded-bl-md'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{message.content}</p>

                        {/* Search Results */}
                        {message.results && message.results.length > 0 && (
                          <div className="mt-4 space-y-3">
                            {message.results.map((result) => (
                              <div
                                key={result.id}
                                className="bg-white rounded-lg p-4 border border-slate-200"
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2">
                                      <span className="text-xs font-medium px-2 py-1 bg-blue-100 text-blue-700 rounded">
                                        {result.lesson.discipline}
                                      </span>
                                      <span
                                        className={`text-xs font-medium px-2 py-1 rounded ${
                                          result.lesson.criticalRating === 'Critical'
                                            ? 'bg-red-100 text-red-700'
                                            : result.lesson.criticalRating === 'High'
                                            ? 'bg-orange-100 text-orange-700'
                                            : result.lesson.criticalRating === 'Medium'
                                            ? 'bg-yellow-100 text-yellow-700'
                                            : 'bg-green-100 text-green-700'
                                        }`}
                                      >
                                        {result.lesson.criticalRating}
                                      </span>
                                      <span className="text-xs text-slate-400">
                                        Similarity: {(result.similarity * 100).toFixed(1)}%
                                      </span>
                                    </div>
                                    <h4 className="font-semibold text-slate-800 mb-1">
                                      {result.lesson.projectName}
                                    </h4>
                                    <p className="text-sm text-slate-600 line-clamp-2">
                                      {result.lesson.description}
                                    </p>
                                    {result.lesson.rootCause && (
                                      <p className="text-xs text-slate-500 mt-2">
                                        <strong>Root Cause:</strong> {result.lesson.rootCause}
                                      </p>
                                    )}
                                  </div>
                                  <button
                                    onClick={() => toggleFavorite(result.id)}
                                    className={`p-2 rounded-lg transition ${
                                      favorites.includes(result.id)
                                        ? 'bg-yellow-100 text-yellow-600'
                                        : 'hover:bg-slate-100 text-slate-400'
                                    }`}
                                  >
                                    <Star className="w-5 h-5" fill={favorites.includes(result.id) ? 'currentColor' : 'none'} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {isSearching && (
                    <div className="flex justify-start">
                      <div className="bg-slate-100 px-5 py-3 rounded-2xl rounded-bl-md">
                        <div className="flex items-center gap-2">
                          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                          <span className="text-slate-600">Searching with FAISS...</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>

                {/* Search Input */}
                <div className="p-4 border-t border-slate-200 bg-slate-50">
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                      placeholder="Type your query to search lessons learned..."
                      className="flex-1 px-5 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition"
                    />
                    <button
                      onClick={handleSearch}
                      disabled={isSearching || !searchQuery.trim()}
                      className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
                    >
                      <Search className="w-5 h-5" />
                      Search
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* History View */}
          {currentView === 'history' && (
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Search History</h3>
              {searchHistory.length === 0 ? (
                <div className="text-center py-12">
                  <History className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500">No search history yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {searchHistory.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition cursor-pointer"
                      onClick={() => setSearchQuery(item.query)}
                    >
                      <div className="flex items-center gap-4">
                        <Search className="w-5 h-5 text-slate-400" />
                        <div>
                          <p className="font-medium text-slate-800">{item.query}</p>
                          <p className="text-sm text-slate-500">
                            {item.timestamp.toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                        {item.resultCount} results
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Favorites View */}
          {currentView === 'favorites' && (
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">
                Favorite Lessons ({favoriteLessons.length})
              </h3>
              {favoriteLessons.length === 0 ? (
                <div className="text-center py-12">
                  <Star className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500">No favorite lessons yet</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {favoriteLessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="border border-slate-200 rounded-xl p-4 hover:shadow-md transition"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xs font-medium px-2 py-1 bg-blue-100 text-blue-700 rounded">
                              {lesson.discipline}
                            </span>
                            <span
                              className={`text-xs font-medium px-2 py-1 rounded ${
                                lesson.criticalRating === 'Critical'
                                  ? 'bg-red-100 text-red-700'
                                  : lesson.criticalRating === 'High'
                                  ? 'bg-orange-100 text-orange-700'
                                  : lesson.criticalRating === 'Medium'
                                  ? 'bg-yellow-100 text-yellow-700'
                                  : 'bg-green-100 text-green-700'
                              }`}
                            >
                              {lesson.criticalRating}
                            </span>
                            <span
                              className={`text-xs font-medium px-2 py-1 rounded ${
                                lesson.status === 'Closed'
                                  ? 'bg-green-100 text-green-700'
                                  : lesson.status === 'In Progress'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {lesson.status}
                            </span>
                          </div>
                          <h4 className="font-semibold text-slate-800 mb-1">
                            {lesson.projectName}
                          </h4>
                          <p className="text-sm text-slate-600 mb-2">{lesson.description}</p>
                          {lesson.rootCause && (
                            <p className="text-xs text-slate-500">
                              <strong>Root Cause:</strong> {lesson.rootCause}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleFavorite(lesson.id)}
                            className="p-2 bg-yellow-100 text-yellow-600 rounded-lg hover:bg-yellow-200 transition"
                          >
                            <Star className="w-5 h-5" fill="currentColor" />
                          </button>
                          <button
                            onClick={() => toggleDownloadSelection(lesson.id)}
                            className={`p-2 rounded-lg transition ${
                              selectedForDownload.includes(lesson.id)
                                ? 'bg-green-100 text-green-600'
                                : 'hover:bg-slate-100 text-slate-400'
                            }`}
                          >
                            <Download className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Admin Upload View */}
          {currentView === 'admin-upload' && (
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <div className="max-w-2xl mx-auto">
                <div className="text-center mb-8">
                  <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <FileSpreadsheet className="w-10 h-10 text-blue-600" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-800">Upload Excel File</h3>
                  <p className="text-slate-500 mt-2">
                    Import lessons learned from an Excel spreadsheet
                  </p>
                </div>

                <div
                  className={`border-2 border-dashed rounded-xl p-8 text-center transition ${
                    selectedFile
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-slate-300 hover:border-blue-400'
                  }`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files[0];
                    if (file) setSelectedFile(file);
                  }}
                >
                  {selectedFile ? (
                    <div>
                      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Check className="w-8 h-8 text-green-600" />
                      </div>
                      <p className="font-medium text-slate-800">{selectedFile.name}</p>
                      <p className="text-sm text-slate-500">
                        {(selectedFile.size / 1024).toFixed(2)} KB
                      </p>
                      <button
                        onClick={() => setSelectedFile(null)}
                        className="mt-4 text-red-600 hover:text-red-700 text-sm"
                      >
                        Remove file
                      </button>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                      <p className="text-slate-600 mb-2">
                        Drag and drop your Excel file here, or
                      </p>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="text-blue-600 hover:text-blue-700 font-medium"
                      >
                        browse to select
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xlsx,.xls"
                        onChange={(e) =>
                          e.target.files?.[0] && setSelectedFile(e.target.files[0])
                        }
                        className="hidden"
                      />
                    </div>
                  )}
                </div>

                <div className="mt-6">
                  <button
                    onClick={handleFileUpload}
                    disabled={!selectedFile || loading}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="w-5 h-5" />
                        Upload and Import
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-8 p-4 bg-slate-50 rounded-xl">
                  <h4 className="font-semibold text-slate-800 mb-2">Required Columns:</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm text-slate-600">
                    <span>• project Name</span>
                    <span>• disciplin</span>
                    <span>• description</span>
                    <span>• LL type</span>
                    <span>• prescreening</span>
                    <span>• critical rating</span>
                    <span>• root cause</span>
                    <span>• corrective action</span>
                    <span>• status</span>
                    <span>• planned date</span>
                    <span>• actual date</span>
                    <span>• notes</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Admin Add Lesson View */}
          {currentView === 'admin-add' && (
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <div className="max-w-3xl mx-auto">
                <h3 className="text-xl font-bold text-slate-800 mb-6">Add New Lesson Learned</h3>
                <form onSubmit={handleAddLesson} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Project Name *
                      </label>
                      <input
                        type="text"
                        value={newLesson.projectName}
                        onChange={(e) => setNewLesson({ ...newLesson, projectName: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none"
                        placeholder="Enter project name"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Discipline *
                      </label>
                      <select
                        value={newLesson.discipline}
                        onChange={(e) => setNewLesson({ ...newLesson, discipline: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none"
                      >
                        {DISCIPLINES.slice(1).map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        LL Type
                      </label>
                      <input
                        type="text"
                        value={newLesson.llType}
                        onChange={(e) => setNewLesson({ ...newLesson, llType: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none"
                        placeholder="e.g., Safety, Quality, Technical"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Critical Rating
                      </label>
                      <select
                        value={newLesson.criticalRating}
                        onChange={(e) => setNewLesson({ ...newLesson, criticalRating: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none"
                      >
                        {CRITICAL_RATINGS.slice(1).map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Description *
                    </label>
                    <textarea
                      value={newLesson.description}
                      onChange={(e) => setNewLesson({ ...newLesson, description: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none resize-none"
                      rows={3}
                      placeholder="Describe the lesson learned"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Root Cause
                    </label>
                    <textarea
                      value={newLesson.rootCause}
                      onChange={(e) => setNewLesson({ ...newLesson, rootCause: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none resize-none"
                      rows={2}
                      placeholder="What was the root cause?"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Corrective Action
                    </label>
                    <textarea
                      value={newLesson.correctiveAction}
                      onChange={(e) => setNewLesson({ ...newLesson, correctiveAction: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none resize-none"
                      rows={2}
                      placeholder="What corrective actions were taken?"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Status
                    </label>
                    <select
                      value={newLesson.status}
                      onChange={(e) => setNewLesson({ ...newLesson, status: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none"
                    >
                      {STATUSES.slice(1).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-4">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 transition flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Plus className="w-5 h-5" />
                          Add Lesson
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setNewLesson({
                          projectName: '',
                          discipline: 'General',
                          description: '',
                          llType: 'General',
                          criticalRating: 'Medium',
                          rootCause: '',
                          correctiveAction: '',
                          status: 'Open'
                        })
                      }
                      className="px-6 py-3 bg-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-300 transition"
                    >
                      Reset
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Admin Manage View */}
          {currentView === 'admin-manage' && (
            <div className="bg-white rounded-2xl shadow-lg">
              {/* Filters */}
              <div className="p-6 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Filter className="w-5 h-5 text-slate-500" />
                    <span className="font-medium text-slate-700">Filters:</span>
                  </div>
                  <select
                    value={filters.discipline}
                    onChange={(e) => setFilters({ ...filters, discipline: e.target.value })}
                    className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none text-sm"
                  >
                    {DISCIPLINES.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select
                    value={filters.criticalRating}
                    onChange={(e) => setFilters({ ...filters, criticalRating: e.target.value })}
                    className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none text-sm"
                  >
                    {CRITICAL_RATINGS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                  <select
                    value={filters.status}
                    onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                    className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none text-sm"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <span className="text-sm text-slate-500 ml-auto">
                    {filteredLessons.length} lessons found
                  </span>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        <input
                          type="checkbox"
                          checked={selectedForDownload.length === filteredLessons.length && filteredLessons.length > 0}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedForDownload(filteredLessons.map((l) => l.id));
                            } else {
                              setSelectedForDownload([]);
                            }
                          }}
                          className="rounded border-slate-300"
                        />
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Project
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Discipline
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Description
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Rating
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center">
                          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
                        </td>
                      </tr>
                    ) : filteredLessons.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                          No lessons found
                        </td>
                      </tr>
                    ) : (
                      filteredLessons.map((lesson) => (
                        <tr key={lesson.id} className="hover:bg-slate-50">
                          <td className="px-6 py-4">
                            <input
                              type="checkbox"
                              checked={selectedForDownload.includes(lesson.id)}
                              onChange={() => toggleDownloadSelection(lesson.id)}
                              className="rounded border-slate-300"
                            />
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-medium text-slate-800">{lesson.projectName}</div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs">
                              {lesson.discipline}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm text-slate-600 line-clamp-2 max-w-xs">
                              {lesson.description}
                            </p>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                lesson.criticalRating === 'Critical'
                                  ? 'bg-red-100 text-red-700'
                                  : lesson.criticalRating === 'High'
                                  ? 'bg-orange-100 text-orange-700'
                                  : lesson.criticalRating === 'Medium'
                                  ? 'bg-yellow-100 text-yellow-700'
                                  : 'bg-green-100 text-green-700'
                              }`}
                            >
                              {lesson.criticalRating}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                lesson.status === 'Closed'
                                  ? 'bg-green-100 text-green-700'
                                  : lesson.status === 'In Progress'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {lesson.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => toggleFavorite(lesson.id)}
                                className={`p-2 rounded-lg transition ${
                                  favorites.includes(lesson.id)
                                    ? 'bg-yellow-100 text-yellow-600'
                                    : 'hover:bg-slate-100 text-slate-400'
                                }`}
                              >
                                <Star className="w-4 h-4" fill={favorites.includes(lesson.id) ? 'currentColor' : 'none'} />
                              </button>
                              <button
                                onClick={() => handleDeleteLesson(lesson.id)}
                                className="p-2 rounded-lg hover:bg-red-100 text-slate-400 hover:text-red-600 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
