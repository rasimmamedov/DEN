'use client';

import React, { useState, useEffect } from 'react';
import { useAuth, canAccessAdmin } from '@/lib/auth';
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Settings,
  ChefHat,
  Package,
  ShoppingCart,
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface RecipeIngredient {
  id?: number;
  name: string;
  amount: number;
  unit: string;
  cost: number;
}

interface Recipe {
  id: string;
  name: string;
  cuisine: string;
  costPrice: number;
  salePrice: number;
  cook_time: number;
  weight: string;
  image_url: string;
  margin: number;
  ingredients?: RecipeIngredient[];
}

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  minStock: number;
}

interface Order {
  id: string;
  number: string;
  items: string;
  sum: number;
  status: string;
  date: string;
}

interface Incident {
  id: string;
  name: string;
  severity: string;
  status: string;
  date: string;
}

interface KitchenSettings {
  id: string;
  name: string;
  address: string;
  activityType: string;
  cuisines: string;
  latitude: number;
  longitude: number;
}

type ActiveTab = 'recipes' | 'inventory' | 'orders' | 'incidents' | 'kitchen';

export default function AdminPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('recipes');
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [kitchenSettings, setKitchenSettings] = useState<KitchenSettings | null>(null);

  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<any>({});
  const [recipePage, setRecipePage] = useState(1);
  const [editIngredients, setEditIngredients] = useState<RecipeIngredient[]>([]);
  const [newIngredients, setNewIngredients] = useState<{ name: string; amount: string; unit: string; cost: string }[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const RECIPES_PER_PAGE = 5;

  // Modal state
  const [modal, setModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'confirm';
    onConfirm?: () => void;
  }>({ show: false, title: '', message: '', type: 'success' });

  const showModal = (message: string, type: 'success' | 'error' = 'success') => {
    setModal({ show: true, title: type === 'success' ? 'Успешно' : 'Ошибка', message, type });
  };

  const showConfirm = (message: string, onConfirm: () => void) => {
    setModal({ show: true, title: 'Подтверждение', message, type: 'confirm', onConfirm });
  };

  const closeModal = () => {
    setModal({ show: false, title: '', message: '', type: 'success' });
  };

  // Fetch recipes
  const fetchRecipes = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/recipes');
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map((r: any) => ({
          id: String(r.id),
          name: r.name,
          cuisine: r.cuisine || r.category || '',
          costPrice: r.costPrice || r.cost || 0,
          salePrice: r.salePrice || r.price || 0,
          cook_time: r.cook_time || 25,
          weight: r.weight || '',
          image_url: r.image_url || '',
          margin: r.margin || 0,
        }));
        setRecipes(mapped);
      }
    } catch (error) {
      showModal('Ошибка при загрузке рецептов', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch inventory
  const fetchInventory = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/inventory');
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map((item: any) => ({
          id: String(item.id),
          name: item.name,
          category: item.category || item.zone || '',
          quantity: item.quantity ?? item.amount ?? 0,
          unit: item.unit || '',
          minStock: item.minStock ?? item.min_stock ?? 0,
        }));
        setInventory(mapped);
      }
    } catch (error) {
      showModal('Ошибка при загрузке склада', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch orders
  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/orders');
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map((o: any) => ({
          id: String(o.id),
          number: o.number || o.order_number || `D-${o.id}`,
          items: typeof o.items === 'string' ? o.items : Array.isArray(o.items) ? o.items.map((i: any) => `${i.name} ×${i.quantity}`).join(', ') : '',
          sum: o.sum || o.total || 0,
          status: o.status || 'Новый',
          date: o.date || o.created_at || '',
        }));
        setOrders(mapped);
      }
    } catch (error) {
      showModal('Ошибка при загрузке заказов', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch incidents
  const fetchIncidents = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/incidents');
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map((inc: any) => ({
          id: String(inc.id),
          name: inc.name || inc.title || '',
          severity: inc.severity || inc.priority || '',
          status: inc.status || '',
          date: inc.date || inc.created_at || '',
        }));
        setIncidents(mapped);
      }
    } catch (error) {
      showModal('Ошибка при загрузке инцидентов', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch kitchen settings
  const fetchKitchenSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/kitchen');
      if (res.ok) {
        const data = await res.json();
        setKitchenSettings(data[0] || null);
        if (data[0]) {
          setFormData(data[0]);
        }
      }
    } catch (error) {
      showModal('Ошибка при загрузке настроек кухни', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load data based on active tab
  useEffect(() => {
    if (activeTab === 'recipes') {
      fetchRecipes();
    } else if (activeTab === 'inventory') {
      fetchInventory();
    } else if (activeTab === 'orders') {
      fetchOrders();
    } else if (activeTab === 'incidents') {
      fetchIncidents();
    } else if (activeTab === 'kitchen') {
      fetchKitchenSettings();
    }
    setEditingId(null);
    setShowForm(false);
    setFormData({});
  }, [activeTab]);

  // Recipe handlers
  const handleAddRecipe = () => {
    setFormData({
      name: '',
      cuisine: 'Основное',
      costPrice: 0,
      salePrice: 0,
      cook_time: 25,
      weight: '',
      image_url: '',
    });
    setEditIngredients([]);
    setNewIngredients([{ name: '', amount: '', unit: 'г', cost: '' }]);
    setShowForm(true);
    setEditingId(null);
  };

  const handleEditRecipe = async (recipe: Recipe) => {
    setFormData({
      ...recipe,
      cook_time: recipe.cook_time || 25,
      weight: recipe.weight || '',
      image_url: recipe.image_url || '',
    });
    setEditingId(recipe.id);
    setShowForm(true);
    setNewIngredients([]);
    // Fetch ingredients
    try {
      const res = await fetch(`/api/recipes?id=${recipe.id}`);
      if (res.ok) {
        const data = await res.json();
        setEditIngredients(data.ingredients || []);
      }
    } catch {
      setEditIngredients([]);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (res.ok) {
        const data = await res.json();
        setFormData((prev: any) => ({ ...prev, image_url: data.url }));
      }
    } catch {}
    setUploadingPhoto(false);
  };

  const handleSaveRecipe = async () => {
    if (!formData.name) {
      showModal('Заполните название рецепта', 'error');
      return;
    }

    try {
      // Calculate total cost from ingredients
      const existingCost = editIngredients.reduce((sum, ing) => sum + (ing.cost || 0), 0);
      const newCost = newIngredients.reduce((sum, ing) => sum + (Number(ing.cost) || 0), 0);
      const totalIngCost = Math.round(existingCost + newCost);
      const recipeCost = formData.costPrice || totalIngCost;
      const recipePrice = formData.salePrice || 0;
      const margin = recipePrice > 0 ? Number((((recipePrice - recipeCost) / recipePrice) * 100).toFixed(1)) : 0;

      if (editingId) {
        // Update existing recipe via PATCH (not PUT — dynamic routes are intercepted by rewrites)
        const res = await fetch('/api/recipes', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: Number(editingId),
            name: formData.name,
            category: formData.cuisine,
            cost: recipeCost,
            price: recipePrice,
            cook_time: formData.cook_time || 25,
            weight: formData.weight || '',
            image_url: formData.image_url || '',
          }),
        });

        if (res.ok) {
          // Update existing ingredients
          for (const ing of editIngredients) {
            if (ing.id) {
              await fetch(`/api/recipe-ingredients/${ing.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: ing.name, amount: ing.amount, unit: ing.unit, cost: ing.cost }),
              });
            }
          }
          // Add new ingredients
          const validNew = newIngredients.filter(ing => ing.name.trim() && Number(ing.amount) > 0);
          for (const ing of validNew) {
            await fetch('/api/recipe-ingredients', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                recipe_id: Number(editingId),
                name: ing.name.trim(),
                amount: Number(ing.amount),
                unit: ing.unit,
                cost: Number(ing.cost) || 0,
              }),
            });
          }
          showModal('Рецепт сохранён успешно');
        } else {
          showModal('Ошибка при сохранении рецепта', 'error');
          return;
        }
      } else {
        // Create new recipe
        const res = await fetch('/api/recipes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: formData.name,
            category: formData.cuisine,
            cost: recipeCost,
            price: recipePrice,
            cook_time: formData.cook_time || 25,
            margin,
            weight: formData.weight || '',
            image_url: formData.image_url || '',
          }),
        });

        if (res.ok) {
          const data = await res.json();
          // Add ingredients
          const validNew = newIngredients.filter(ing => ing.name.trim() && Number(ing.amount) > 0);
          for (const ing of validNew) {
            await fetch('/api/recipe-ingredients', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                recipe_id: data.id,
                name: ing.name.trim(),
                amount: Number(ing.amount),
                unit: ing.unit,
                cost: Number(ing.cost) || 0,
              }),
            });
          }
          showModal('Рецепт добавлен успешно');
        } else {
          showModal('Ошибка при добавлении рецепта', 'error');
          return;
        }
      }

      setShowForm(false);
      setEditingId(null);
      setFormData({});
      setEditIngredients([]);
      setNewIngredients([]);
      fetchRecipes();
    } catch (error) {
      showModal('Ошибка при сохранении рецепта', 'error');
    }
  };

  const handleDeleteRecipe = (id: string) => {
    showConfirm('Вы уверены, что хотите удалить рецепт?', async () => {
      try {
        const res = await fetch('/api/recipes', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: Number(id) }),
        });
        if (res.ok) {
          showModal('Рецепт удалён');
          fetchRecipes();
        } else {
          showModal('Ошибка при удалении рецепта', 'error');
        }
      } catch (error) {
        showModal('Ошибка при удалении рецепта', 'error');
      }
    });
  };

  const deleteEditIngredient = async (ingId: number) => {
    setEditIngredients(prev => prev.filter(i => i.id !== ingId));
    try {
      await fetch(`/api/recipe-ingredients/${ingId}`, { method: 'DELETE' });
    } catch {}
  };

  // Pagination helpers
  const totalRecipePages = Math.max(1, Math.ceil(recipes.length / RECIPES_PER_PAGE));
  const paginatedRecipes = recipes.slice((recipePage - 1) * RECIPES_PER_PAGE, recipePage * RECIPES_PER_PAGE);

  // Inventory handlers
  const handleAddInventory = () => {
    setFormData({
      name: '',
      category: 'Мясо',
      quantity: 0,
      unit: 'кг',
      minStock: 0,
    });
    setShowForm(true);
    setEditingId(null);
  };

  const handleEditInventory = (item: InventoryItem) => {
    setFormData(item);
    setEditingId(item.id);
    setShowForm(true);
  };

  const handleSaveInventory = async () => {
    if (!formData.name || !formData.category) {
      showModal('Заполните все обязательные поля', 'error');
      return;
    }

    try {
      const url = editingId ? `/api/inventory/${editingId}` : '/api/inventory';
      const method = editingId ? 'PUT' : 'POST';

      const apiData = {
        name: formData.name,
        zone: formData.category,
        amount: formData.quantity,
        unit: formData.unit,
        min_stock: formData.minStock,
      };
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(apiData),
      });

      if (res.ok) {
        showModal('Позиция сохранена успешно');
        setShowForm(false);
        setEditingId(null);
        setFormData({});
        fetchInventory();
      } else {
        showModal('Ошибка при сохранении позиции', 'error');
      }
    } catch (error) {
      showModal('Ошибка при сохранении позиции', 'error');
    }
  };

  const handleDeleteInventory = (id: string) => {
    showConfirm('Вы уверены, что хотите удалить позицию?', async () => {
      try {
        const res = await fetch(`/api/inventory/${id}`, { method: 'DELETE' });
        if (res.ok) {
          showModal('Позиция удалена');
          fetchInventory();
        } else {
          showModal('Ошибка при удалении позиции', 'error');
        }
      } catch (error) {
        showModal('Ошибка при удалении позиции', 'error');
      }
    });
  };

  // Order handlers
  const handleUpdateOrderStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });

      if (res.ok) {
        showModal('Статус обновлён');
        fetchOrders();
      } else {
        showModal('Ошибка при обновлении статуса', 'error');
      }
    } catch (error) {
      showModal('Ошибка при обновлении статуса', 'error');
    }
  };

  // Incident handlers
  const handleUpdateIncidentStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/incidents/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });

      if (res.ok) {
        showModal('Статус инцидента обновлён');
        fetchIncidents();
      } else {
        showModal('Ошибка при обновлении статуса инцидента', 'error');
      }
    } catch (error) {
      showModal('Ошибка при обновлении статуса инцидента', 'error');
    }
  };

  // Kitchen settings handlers
  const handleSaveKitchenSettings = async () => {
    if (!formData.name || !formData.address) {
      showModal('Заполните все обязательные поля', 'error');
      return;
    }

    try {
      const url = formData.id ? `/api/kitchen/${formData.id}` : '/api/kitchen';
      const method = formData.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        showModal('Настройки сохранены успешно');
        fetchKitchenSettings();
      } else {
        showModal('Ошибка при сохранении настроек', 'error');
      }
    } catch (error) {
      showModal('Ошибка при сохранении настроек', 'error');
    }
  };

  const getStockStatus = (quantity: number, minStock: number) => {
    if (quantity <= minStock) return 'Низкий';
    return 'Нормально';
  };

  const calculateMargin = (costPrice: number, salePrice: number) => {
    if (!salePrice || salePrice === 0) return '0%';
    return (((salePrice - costPrice) / salePrice) * 100).toFixed(1) + '%';
  };

  if (!canAccessAdmin(user)) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white rounded-xl p-8 shadow-sm text-center max-w-md">
          <div className="text-4xl mb-4">🔒</div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Нет доступа</h2>
          <p className="text-gray-500">Только владелец заведения имеет доступ к панели администратора.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Панель администратора</h1>

        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          <button
            onClick={() => setActiveTab('recipes')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition ${
              activeTab === 'recipes'
                ? 'bg-blue-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <ChefHat size={20} />
            Рецепты
          </button>
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition ${
              activeTab === 'inventory'
                ? 'bg-blue-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Package size={20} />
            Склад
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition ${
              activeTab === 'orders'
                ? 'bg-blue-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <ShoppingCart size={20} />
            Заказы
          </button>
          <button
            onClick={() => setActiveTab('incidents')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition ${
              activeTab === 'incidents'
                ? 'bg-blue-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <AlertTriangle size={20} />
            Инциденты
          </button>
          <button
            onClick={() => setActiveTab('kitchen')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition ${
              activeTab === 'kitchen'
                ? 'bg-blue-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Settings size={20} />
            Кухня
          </button>
        </div>

        {/* Recipes Tab */}
        {activeTab === 'recipes' && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Рецепты</h2>
              {!showForm && (
                <button
                  onClick={handleAddRecipe}
                  className="flex items-center gap-2 bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition"
                >
                  <Plus size={20} />
                  Добавить рецепт
                </button>
              )}
            </div>

            {showForm && (
              <div className="bg-gray-50 p-6 rounded-lg mb-6 border border-gray-200">
                <h3 className="text-lg font-semibold mb-4 text-gray-900">
                  {editingId ? 'Редактировать рецепт' : 'Добавить рецепт'}
                </h3>

                {/* Row 1: Photo + Name */}
                <div className="flex gap-4 mb-4">
                  <label className="relative w-20 h-20 rounded-lg overflow-hidden cursor-pointer group flex-shrink-0 border border-gray-300 bg-white">
                    {formData.image_url ? (
                      <>
                        <img src={formData.image_url} alt="" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                          <Camera className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                        {uploadingPhoto ? (
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
                        ) : (
                          <Camera className="w-6 h-6 text-gray-400 group-hover:text-blue-500" />
                        )}
                      </div>
                    )}
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Название</label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Название рецепта"
                    />
                  </div>
                </div>

                {/* Row 2: Category, Cook time, Weight */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Категория</label>
                    <select
                      value={formData.cuisine || 'Основное'}
                      onChange={(e) => setFormData({ ...formData, cuisine: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option>Основное</option>
                      <option>Паста</option>
                      <option>Салаты</option>
                      <option>Супы</option>
                      <option>Пицца</option>
                      <option>Десерты</option>
                      <option>Напитки</option>
                      <option>Закуски</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Время (мин)</label>
                    <input
                      type="number"
                      value={formData.cook_time || 25}
                      onChange={(e) => setFormData({ ...formData, cook_time: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Выход/Вес</label>
                    <input
                      type="text"
                      value={formData.weight || ''}
                      onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="1 порция (300г)"
                    />
                  </div>
                </div>

                {/* Row 3: Price, Cost */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Цена продажи (₸)</label>
                    <input
                      type="number"
                      value={formData.salePrice || 0}
                      onChange={(e) => setFormData({ ...formData, salePrice: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Себестоимость (₸)</label>
                    <input
                      type="number"
                      value={formData.costPrice || 0}
                      onChange={(e) => setFormData({ ...formData, costPrice: parseFloat(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-center">
                      <span className="text-xs text-green-600 uppercase">Маржа</span>
                      <div className="font-bold text-green-700">
                        {formData.salePrice > 0 ? (((formData.salePrice - (formData.costPrice || 0)) / formData.salePrice) * 100).toFixed(1) : '0'}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Ingredients */}
                <div className="mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-sm font-medium text-gray-700">Ингредиенты</label>
                    <button
                      onClick={() => setNewIngredients([...newIngredients, { name: '', amount: '', unit: 'г', cost: '' }])}
                      className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
                    >
                      <Plus size={14} /> Добавить
                    </button>
                  </div>

                  <div className="space-y-2">
                    {/* Existing ingredients */}
                    {editIngredients.map(ing => (
                      <div key={ing.id} className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
                        <input type="text" value={ing.name}
                          onChange={e => setEditIngredients(prev => prev.map(i => i.id === ing.id ? { ...i, name: e.target.value } : i))}
                          className="flex-1 bg-transparent text-sm border-0 focus:outline-none min-w-0" />
                        <input type="number" value={ing.amount}
                          onChange={e => setEditIngredients(prev => prev.map(i => i.id === ing.id ? { ...i, amount: Number(e.target.value) } : i))}
                          className="w-16 text-center border border-gray-300 rounded px-1 py-1 text-sm focus:outline-none" />
                        <select value={ing.unit}
                          onChange={e => setEditIngredients(prev => prev.map(i => i.id === ing.id ? { ...i, unit: e.target.value } : i))}
                          className="w-14 border border-gray-300 rounded px-1 py-1 text-xs focus:outline-none">
                          <option value="г">г</option><option value="мл">мл</option><option value="шт">шт</option><option value="кг">кг</option><option value="л">л</option>
                        </select>
                        <input type="number" value={ing.cost}
                          onChange={e => setEditIngredients(prev => prev.map(i => i.id === ing.id ? { ...i, cost: Number(e.target.value) } : i))}
                          className="w-16 text-center border border-gray-300 rounded px-1 py-1 text-sm focus:outline-none" />
                        <span className="text-xs text-gray-400">₸</span>
                        <button onClick={() => ing.id && deleteEditIngredient(ing.id)} className="text-gray-400 hover:text-red-500">
                          <X size={14} />
                        </button>
                      </div>
                    ))}

                    {/* New ingredients */}
                    {newIngredients.map((ing, idx) => (
                      <div key={`new-${idx}`} className="flex items-center gap-2 bg-blue-50/50 border border-blue-100 rounded-lg px-3 py-2">
                        <input type="text" value={ing.name} placeholder="Название"
                          onChange={e => { const u = [...newIngredients]; u[idx].name = e.target.value; setNewIngredients(u); }}
                          className="flex-1 bg-transparent text-sm border-0 placeholder-gray-400 focus:outline-none min-w-0" />
                        <input type="number" value={ing.amount} placeholder="0"
                          onChange={e => { const u = [...newIngredients]; u[idx].amount = e.target.value; setNewIngredients(u); }}
                          className="w-16 text-center border border-gray-300 rounded px-1 py-1 text-sm focus:outline-none" />
                        <select value={ing.unit}
                          onChange={e => { const u = [...newIngredients]; u[idx].unit = e.target.value; setNewIngredients(u); }}
                          className="w-14 border border-gray-300 rounded px-1 py-1 text-xs focus:outline-none">
                          <option value="г">г</option><option value="мл">мл</option><option value="шт">шт</option><option value="кг">кг</option><option value="л">л</option>
                        </select>
                        <input type="number" value={ing.cost} placeholder="0"
                          onChange={e => { const u = [...newIngredients]; u[idx].cost = e.target.value; setNewIngredients(u); }}
                          className="w-16 text-center border border-gray-300 rounded px-1 py-1 text-sm focus:outline-none" />
                        <span className="text-xs text-gray-400">₸</span>
                        <button onClick={() => setNewIngredients(newIngredients.filter((_, i) => i !== idx))} className="text-gray-400 hover:text-red-500">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 mt-6">
                  <button onClick={handleSaveRecipe}
                    className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition">
                    <Save size={20} /> Сохранить
                  </button>
                  <button onClick={() => { setShowForm(false); setEditingId(null); setFormData({}); setEditIngredients([]); setNewIngredients([]); }}
                    className="flex items-center gap-2 bg-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-400 transition">
                    <X size={20} /> Отмена
                  </button>
                </div>
              </div>
            )}

            {recipes.length > 0 ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-50">
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Фото</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Название</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Категория</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Себестоимость</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Цена</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Маржа</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Время</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedRecipes.map((recipe, index) => (
                        <tr key={recipe.id}
                          className={`border-b border-gray-200 transition ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-gray-100`}>
                          <td className="px-4 py-3">
                            {recipe.image_url ? (
                              <img src={recipe.image_url} alt={recipe.name} className="w-10 h-10 rounded-lg object-cover" />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center">
                                <ChefHat size={16} className="text-gray-400" />
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm font-medium text-gray-900">{recipe.name}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">{recipe.cuisine}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">{recipe.costPrice}₸</td>
                          <td className="px-4 py-3 text-sm font-semibold text-blue-600">{recipe.salePrice}₸</td>
                          <td className="px-4 py-3 text-sm">
                            <span className="text-green-600 font-semibold">{calculateMargin(recipe.costPrice, recipe.salePrice)}</span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600">{recipe.cook_time} мин</td>
                          <td className="px-4 py-3 text-sm flex gap-2">
                            <button onClick={() => handleEditRecipe(recipe)}
                              className="bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 transition">
                              <Pencil size={16} />
                            </button>
                            <button onClick={() => handleDeleteRecipe(recipe.id)}
                              className="bg-red-500 text-white p-2 rounded-lg hover:bg-red-600 transition">
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalRecipePages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                    <span className="text-sm text-gray-600">
                      Показано {(recipePage - 1) * RECIPES_PER_PAGE + 1}–{Math.min(recipePage * RECIPES_PER_PAGE, recipes.length)} из {recipes.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setRecipePage(p => Math.max(1, p - 1))}
                        disabled={recipePage <= 1}
                        className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                      >
                        <ChevronLeft size={16} /> Назад
                      </button>
                      {Array.from({ length: totalRecipePages }, (_, i) => i + 1).map(p => (
                        <button key={p} onClick={() => setRecipePage(p)}
                          className={`w-8 h-8 rounded-lg text-sm font-medium transition ${
                            p === recipePage ? 'bg-blue-500 text-white' : 'text-gray-700 hover:bg-gray-100'
                          }`}>
                          {p}
                        </button>
                      ))}
                      <button
                        onClick={() => setRecipePage(p => Math.min(totalRecipePages, p + 1))}
                        disabled={recipePage >= totalRecipePages}
                        className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                      >
                        Вперёд <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">Нет рецептов</p>
              </div>
            )}
          </div>
        )}

        {/* Inventory Tab */}
        {activeTab === 'inventory' && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Склад</h2>
              {!showForm && (
                <button
                  onClick={handleAddInventory}
                  className="flex items-center gap-2 bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition"
                >
                  <Plus size={20} />
                  Добавить позицию
                </button>
              )}
            </div>

            {showForm && (
              <div className="bg-gray-50 p-6 rounded-lg mb-6 border border-gray-200">
                <h3 className="text-lg font-semibold mb-4 text-gray-900">
                  {editingId ? 'Редактировать позицию' : 'Добавить позицию'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Название
                    </label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Название позиции"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Категория
                    </label>
                    <select
                      value={formData.category || 'Мясо'}
                      onChange={(e) =>
                        setFormData({ ...formData, category: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option>Мясо</option>
                      <option>Бакалея</option>
                      <option>Овощи</option>
                      <option>Специи</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Количество
                    </label>
                    <input
                      type="number"
                      value={formData.quantity || 0}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          quantity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Единица измерения
                    </label>
                    <select
                      value={formData.unit || 'кг'}
                      onChange={(e) =>
                        setFormData({ ...formData, unit: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option>кг</option>
                      <option>л</option>
                      <option>шт</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Минимальный остаток
                    </label>
                    <input
                      type="number"
                      value={formData.minStock || 0}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          minStock: parseFloat(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </div>
                </div>
                <div className="flex gap-2 mt-6">
                  <button
                    onClick={handleSaveInventory}
                    className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition"
                  >
                    <Save size={20} />
                    Сохранить
                  </button>
                  <button
                    onClick={() => {
                      setShowForm(false);
                      setEditingId(null);
                      setFormData({});
                    }}
                    className="flex items-center gap-2 bg-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-400 transition"
                  >
                    <X size={20} />
                    Отмена
                  </button>
                </div>
              </div>
            )}

            {inventory.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        ID
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Название
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Категория
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Количество
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Ед.изм.
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Мин.остаток
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Статус
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.map((item, index) => (
                      <tr
                        key={item.id}
                        className={`border-b border-gray-200 transition ${
                          index % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                        } hover:bg-gray-100`}
                      >
                        <td className="px-6 py-4 text-sm text-gray-700">{item.id}</td>
                        <td className="px-6 py-4 text-sm text-gray-700">{item.name}</td>
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {item.category}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {item.quantity}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">{item.unit}</td>
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {item.minStock}
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              getStockStatus(item.quantity, item.minStock) === 'Низкий'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-green-100 text-green-800'
                            }`}
                          >
                            {getStockStatus(item.quantity, item.minStock)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm flex gap-2">
                          <button
                            onClick={() => handleEditInventory(item)}
                            className="bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 transition"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteInventory(item.id)}
                            className="bg-red-500 text-white p-2 rounded-lg hover:bg-red-600 transition"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">Нет позиций на складе</p>
              </div>
            )}
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Заказы</h2>

            {orders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        ID
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Номер
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Позиции
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Сумма
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Статус
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Дата
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order, index) => (
                      <tr
                        key={order.id}
                        className={`border-b border-gray-200 transition ${
                          index % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                        } hover:bg-gray-100`}
                      >
                        <td className="px-6 py-4 text-sm text-gray-700">{order.id}</td>
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {order.number}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700 max-w-xs truncate">
                          {order.items}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {order.sum}₸
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <select
                            value={order.status}
                            onChange={(e) =>
                              handleUpdateOrderStatus(order.id, e.target.value)
                            }
                            className="px-3 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option>Новый</option>
                            <option>Готовится</option>
                            <option>Готов</option>
                            <option>Выдан</option>
                          </select>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">{order.date}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">-</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">Нет заказов</p>
              </div>
            )}
          </div>
        )}

        {/* Incidents Tab */}
        {activeTab === 'incidents' && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Инциденты</h2>

            {incidents.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        ID
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Название
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Серьёзность
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Статус
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Дата
                      </th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {incidents.map((incident, index) => (
                      <tr
                        key={incident.id}
                        className={`border-b border-gray-200 transition ${
                          index % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                        } hover:bg-gray-100`}
                      >
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {incident.id}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {incident.name}
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              incident.severity === 'Высокая'
                                ? 'bg-red-100 text-red-800'
                                : incident.severity === 'Средняя'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {incident.severity}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <select
                            value={incident.status}
                            onChange={(e) =>
                              handleUpdateIncidentStatus(incident.id, e.target.value)
                            }
                            className="px-3 py-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option>Активный</option>
                            <option>Решён</option>
                          </select>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700">
                          {incident.date}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">-</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">Нет инцидентов</p>
              </div>
            )}
          </div>
        )}

        {/* Kitchen Tab */}
        {activeTab === 'kitchen' && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Настройки кухни</h2>

            {kitchenSettings ? (
              <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Название
                    </label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Название кухни"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Адрес
                    </label>
                    <input
                      type="text"
                      value={formData.address || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, address: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Адрес кухни"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Тип деятельности
                    </label>
                    <input
                      type="text"
                      value={formData.activityType || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, activityType: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Тип деятельности"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Кухни (через запятую)
                    </label>
                    <input
                      type="text"
                      value={formData.cuisines || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, cuisines: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Казахская, Европейская"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Широта
                    </label>
                    <input
                      type="number"
                      value={formData.latitude || 0}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          latitude: parseFloat(e.target.value),
                        })
                      }
                      step="0.000001"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Долгота
                    </label>
                    <input
                      type="number"
                      value={formData.longitude || 0}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          longitude: parseFloat(e.target.value),
                        })
                      }
                      step="0.000001"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </div>
                </div>
                <div className="flex gap-2 mt-6">
                  <button
                    onClick={handleSaveKitchenSettings}
                    className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition"
                  >
                    <Save size={20} />
                    Сохранить
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">Настройки кухни не найдены</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal */}
      {modal.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              {modal.type === 'success' && (
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              )}
              {modal.type === 'error' && (
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
              )}
              {modal.type === 'confirm' && (
                <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
              )}
              <h3 className="text-lg font-bold text-gray-900">{modal.title}</h3>
            </div>
            <p className="text-gray-600 mb-6 ml-[52px]">{modal.message}</p>
            <div className="flex justify-end gap-3">
              {modal.type === 'confirm' ? (
                <>
                  <button
                    onClick={closeModal}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-medium"
                  >
                    Отмена
                  </button>
                  <button
                    onClick={() => {
                      closeModal();
                      modal.onConfirm?.();
                    }}
                    className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition font-medium"
                  >
                    Удалить
                  </button>
                </>
              ) : (
                <button
                  onClick={closeModal}
                  className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition font-medium"
                >
                  OK
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
