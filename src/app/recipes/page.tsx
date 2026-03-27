'use client';

import { useState, useEffect } from 'react';
import { X, Plus, Upload, Search, Clock, CheckCircle, AlertCircle, Minus, Camera, Image as ImageIcon } from 'lucide-react';
import { useAuth, canViewCost, canEditPrice, canEditRecipes, canDeleteRecipes } from '@/lib/auth';

interface Ingredient {
  id: number;
  name: string;
  amount: number;
  unit: string;
  cost: number;
}

interface Recipe {
  id: number;
  name: string;
  category: string;
  cost: number;
  price: number;
  margin: number;
  cook_time: number;
  image_url: string;
  weight: string;
  ingredients?: Ingredient[];
}

// ─── Image Upload Component ───────────────────────────────────────
function ImageUploader({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<'upload' | 'url'>(value && value.startsWith('http') ? 'url' : 'upload');
  const [preview, setPreview] = useState(value || '');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show local preview immediately
    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        onChange(data.url);
        setPreview(data.url);
      } else {
        const err = await res.json();
        alert(err.error || 'Ошибка загрузки');
        setPreview('');
      }
    } catch {
      alert('Ошибка загрузки файла');
      setPreview('');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mb-5">
      <div className="flex items-center justify-between mb-1">
        <label className="block text-sm font-medium text-gray-700">Фото блюда</label>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`text-xs px-2 py-0.5 rounded ${mode === 'upload' ? 'bg-blue-100 text-blue-700' : 'text-gray-400 hover:text-gray-600'}`}
          >
            Загрузить
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`text-xs px-2 py-0.5 rounded ${mode === 'url' ? 'bg-blue-100 text-blue-700' : 'text-gray-400 hover:text-gray-600'}`}
          >
            URL
          </button>
        </div>
      </div>

      {mode === 'upload' ? (
        <div className="relative">
          {preview ? (
            <div className="relative w-full h-40 rounded-lg overflow-hidden border border-gray-200">
              <img src={preview} alt="Preview" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/0 hover:bg-black/30 transition-colors flex items-center justify-center group">
                <label className="cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 flex items-center gap-1">
                  <Camera className="w-4 h-4" />
                  Заменить
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
              </div>
              {uploading && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                </div>
              )}
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors">
              {uploading ? (
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              ) : (
                <>
                  <Camera className="w-8 h-8 text-gray-400 mb-2" />
                  <span className="text-sm text-gray-500">Нажмите для загрузки фото</span>
                  <span className="text-xs text-gray-400 mt-1">JPG, PNG, WebP до 5 МБ</span>
                </>
              )}
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
          )}
        </div>
      ) : (
        <input
          type="text"
          value={value}
          onChange={e => { onChange(e.target.value); setPreview(e.target.value); }}
          placeholder="https://..."
          className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      )}
    </div>
  );
}

// ─── Toast ─────────────────────────────────────────────────────
function Toast({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div className={`fixed top-4 right-4 z-[60] flex items-center gap-2 px-5 py-3 rounded-lg shadow-lg text-sm font-medium ${
      type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
    }`}>
      {type === 'success' ? <CheckCircle className="w-5 h-5 text-green-500" /> : <AlertCircle className="w-5 h-5 text-red-500" />}
      {message}
    </div>
  );
}

// ─── Empty State ───────────────────────────────────────────────
function EmptyState({ onLoadRecipes, onOpenCatalog, loading }: { onLoadRecipes: () => void; onOpenCatalog: () => void; loading: boolean }) {
  return (
    <div className="border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center py-20 px-6">
      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-6">
        <Upload className="w-7 h-7 text-gray-400" />
      </div>
      <h2 className="text-xl font-bold text-gray-900 mb-2 text-center">Рецепты ещё не загружены</h2>
      <p className="text-gray-500 mb-8 text-center max-w-sm">Импортируйте рецепты или добавьте из каталога</p>
      <div className="flex gap-3">
        <button
          onClick={onLoadRecipes}
          disabled={loading}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
        >
          <Upload className="w-4 h-4" />
          {loading ? 'Загрузка...' : 'Загрузить рецепты'}
        </button>
        <button
          onClick={onOpenCatalog}
          className="flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold py-3 px-6 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Добавить из каталога
        </button>
      </div>
    </div>
  );
}

// ─── Recipe Card ───────────────────────────────────────────────
function RecipeCard({ recipe, onClick, showCost = true }: { recipe: Recipe; onClick: () => void; showCost?: boolean }) {
  const categoryColors: Record<string, string> = {
    'Основное': 'bg-blue-500',
    'Паста': 'bg-orange-500',
    'Салаты': 'bg-green-500',
    'Супы': 'bg-red-500',
    'Пицца': 'bg-purple-500',
    'Десерты': 'bg-pink-500',
  };

  const bgColor = categoryColors[recipe.category] || 'bg-gray-500';

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
    >
      {/* Image */}
      <div className="relative h-44 bg-gray-100">
        {recipe.image_url ? (
          <img
            src={recipe.image_url}
            alt={recipe.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300">
            <Upload className="w-10 h-10" />
          </div>
        )}
        {recipe.category && (
          <span className={`absolute top-3 right-3 ${bgColor} text-white text-xs font-semibold px-3 py-1 rounded-full`}>
            {recipe.category}
          </span>
        )}
      </div>

      {/* Info */}
      <div className="p-4">
        <h3 className="font-bold text-gray-900 text-base mb-3">{recipe.name}</h3>
        {showCost ? (
          <>
            <div className="flex justify-between items-center text-sm mb-1">
              <span className="text-gray-400 text-xs uppercase tracking-wide">Себестоимость</span>
              <span className="text-gray-400 text-xs uppercase tracking-wide">Цена</span>
            </div>
            <div className="flex justify-between items-center mb-3">
              <span className="font-semibold text-gray-900">{recipe.cost} ₸</span>
              <span className="font-bold text-blue-600">{recipe.price} ₸</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs">
                <Clock className="w-3 h-3" />
                {recipe.cook_time} мин
              </span>
              <span className="text-green-600 font-semibold text-sm">{recipe.margin}% маржа</span>
            </div>
          </>
        ) : (
          <div className="flex items-center text-sm">
            <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs">
              <Clock className="w-3 h-3" />
              {recipe.cook_time} мин
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Recipe Detail Modal ───────────────────────────────────────
function RecipeDetailModal({ recipeId, onClose, onUpdate }: { recipeId: number; onClose: () => void; onUpdate: () => void }) {
  const { user } = useAuth();
  const allowEdit = canEditRecipes(user);
  const allowPriceEdit = canEditPrice(user);
  const showCost = canViewCost(user);
  const allowDelete = canDeleteRecipes(user);

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Editable fields
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCookTime, setEditCookTime] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editIngredients, setEditIngredients] = useState<Ingredient[]>([]);
  const [newIngredients, setNewIngredients] = useState<{ name: string; amount: string; unit: string; cost: string }[]>([]);
  // Unit costs (price per 1 unit) — calculated from initial data
  const [unitCosts, setUnitCosts] = useState<Record<number, number>>({});

  const categories = ['Основное', 'Паста', 'Салаты', 'Супы', 'Пицца', 'Десерты', 'Напитки', 'Закуски'];

  useEffect(() => {
    const fetchRecipe = async () => {
      try {
        const res = await fetch(`/api/recipes?id=${recipeId}`);
        if (res.ok) {
          const data = await res.json();
          setRecipe(data);
          setEditName(data.name || '');
          setEditCategory(data.category || 'Основное');
          setEditPrice(String(data.price || 0));
          setEditCookTime(String(data.cook_time || 25));
          setEditWeight(data.weight || '');
          setEditIngredients(data.ingredients || []);
          // Calculate unit costs from initial data
          const uc: Record<number, number> = {};
          (data.ingredients || []).forEach((ing: Ingredient) => {
            uc[ing.id] = ing.amount > 0 ? ing.cost / ing.amount : 0;
          });
          setUnitCosts(uc);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchRecipe();
  }, [recipeId]);

  // Auto-calc cost from ingredients (cost is already total per ingredient, not per-unit)
  const ingredientsCost = editIngredients.reduce((sum, ing) => sum + (ing.cost || 0), 0);
  const newIngCost = newIngredients.reduce((sum, ing) => sum + (Number(ing.cost) || 0), 0);
  const totalCost = Math.round(ingredientsCost + newIngCost);
  const margin = Number(editPrice) > 0 ? (((Number(editPrice) - totalCost) / Number(editPrice)) * 100).toFixed(1) : '0';

  const updateIngredientField = (ingId: number, field: keyof Ingredient, value: any) => {
    setEditIngredients(prev => prev.map(i => {
      if (i.id !== ingId) return i;
      const updated = { ...i, [field]: value };
      // When amount changes, recalculate cost proportionally using unit cost
      if (field === 'amount' && unitCosts[ingId] !== undefined) {
        updated.cost = Math.round(unitCosts[ingId] * Number(value));
      }
      // When cost changes manually, recalculate unit cost
      if (field === 'cost' && i.amount > 0) {
        setUnitCosts(prev => ({ ...prev, [ingId]: Number(value) / i.amount }));
      }
      return updated;
    }));
  };

  const deleteIngredient = async (ingId: number) => {
    setEditIngredients(prev => prev.filter(i => i.id !== ingId));
    try {
      await fetch(`/api/recipe-ingredients/${ingId}`, { method: 'DELETE' });
    } catch {}
  };

  const addNewIngredientRow = () => {
    setNewIngredients([...newIngredients, { name: '', amount: '', unit: 'г', cost: '' }]);
  };

  const updateNewIngredient = (index: number, field: string, value: string) => {
    const updated = [...newIngredients];
    (updated[index] as any)[field] = value;
    setNewIngredients(updated);
  };

  const removeNewIngredient = (index: number) => {
    setNewIngredients(newIngredients.filter((_, i) => i !== index));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !recipe) return;
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        await fetch('/api/recipes', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: recipe.id, image_url: data.url }),
        });
        setRecipe({ ...recipe, image_url: data.url });
      }
    } catch {}
    setUploadingPhoto(false);
  };

  const handleSave = async () => {
    if (!recipe) return;
    setSaving(true);
    try {
      // 1. Update recipe fields
      await fetch('/api/recipes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: recipe.id,
          name: editName.trim(),
          category: editCategory,
          price: Number(editPrice),
          cost: totalCost,
          cook_time: Number(editCookTime) || 25,
          weight: editWeight.trim(),
        }),
      });

      // 2. Update existing ingredients
      for (const ing of editIngredients) {
        await fetch(`/api/recipe-ingredients/${ing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: ing.name, amount: ing.amount, unit: ing.unit, cost: ing.cost }),
        });
      }

      // 3. Add new ingredients
      const validNew = newIngredients.filter(ing => ing.name.trim() && Number(ing.amount) > 0);
      for (const ing of validNew) {
        await fetch('/api/recipe-ingredients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipe_id: recipe.id,
            name: ing.name.trim(),
            amount: Number(ing.amount),
            unit: ing.unit,
            cost: Number(ing.cost) || 0,
          }),
        });
      }

      onUpdate();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
        </div>
      </div>
    );
  }

  if (!recipe) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6">
          {/* Header */}
          <div className="flex justify-between items-start mb-4">
            <div>
              <h2 className="text-lg font-bold text-gray-900">{allowEdit ? 'Редактирование блюда' : 'Просмотр блюда'}</h2>
              {!allowEdit && <p className="text-xs text-gray-400 mt-0.5">Только просмотр</p>}
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Photo + Name row */}
          <div className="flex gap-4 mb-4">
            <label className="relative w-20 h-20 rounded-lg overflow-hidden cursor-pointer group flex-shrink-0 border border-gray-200">
              {recipe.image_url ? (
                <>
                  <img src={recipe.image_url} alt={editName} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                    <Camera className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </>
              ) : (
                <div className="w-full h-full bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                  {uploadingPhoto ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
                  ) : (
                    <Camera className="w-6 h-6 text-gray-400 group-hover:text-blue-500" />
                  )}
                </div>
              )}
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              {uploadingPhoto && recipe.image_url && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
                </div>
              )}
            </label>
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-500 mb-1">Название</label>
              <input
                type="text"
                value={editName}
                onChange={e => setEditName(e.target.value)}
                readOnly={!allowEdit}
                className={`w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${!allowEdit ? 'bg-gray-50 cursor-default' : ''}`}
              />
            </div>
          </div>

          {/* Category + Cook time */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Категория</label>
              <select
                value={editCategory}
                onChange={e => setEditCategory(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Время (мин)</label>
              <input
                type="number"
                value={editCookTime}
                onChange={e => setEditCookTime(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Price + Weight row */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            {showCost && (
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Цена продажи ₸</label>
                <input
                  type="number"
                  value={editPrice}
                  onChange={e => setEditPrice(e.target.value)}
                  readOnly={!allowPriceEdit}
                  className={`w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${!allowPriceEdit ? 'bg-gray-50 cursor-default' : ''}`}
                />
                {!allowPriceEdit && allowEdit && <p className="text-[10px] text-gray-400 mt-1">Только владелец меняет цену</p>}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Выход/Вес</label>
              <input
                type="text"
                value={editWeight}
                onChange={e => setEditWeight(e.target.value)}
                readOnly={!allowEdit}
                placeholder="1 порция (300г)"
                className={`w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${!allowEdit ? 'bg-gray-50 cursor-default' : ''}`}
              />
            </div>
          </div>

          {/* Auto-calculated cost + margin summary */}
          {showCost && (
            <div className="flex gap-3 mb-5">
              <div className="flex-1 bg-blue-50 border border-blue-100 rounded-lg px-4 py-2.5 text-center">
                <div className="text-xs text-blue-400 uppercase">Себестоимость</div>
                <div className="font-bold text-lg text-blue-700">{totalCost} ₸</div>
              </div>
              <div className="flex-1 bg-green-50 border border-green-100 rounded-lg px-4 py-2.5 text-center">
                <div className="text-xs text-green-400 uppercase">Маржа</div>
                <div className="font-bold text-lg text-green-700">{margin}%</div>
              </div>
            </div>
          )}

          {/* Ingredients */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-900 text-sm">Ингредиенты ({editIngredients.length + newIngredients.length})</h3>
              <button
                onClick={addNewIngredientRow}
                className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Добавить
              </button>
            </div>

            <div className="space-y-2">
              {/* Existing ingredients */}
              {editIngredients.map(ing => (
                <div key={ing.id} className="flex items-center gap-2 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                  <input
                    type="text"
                    value={ing.name}
                    onChange={e => updateIngredientField(ing.id, 'name', e.target.value)}
                    className="flex-1 bg-transparent border-0 text-sm text-gray-800 font-medium focus:outline-none focus:ring-0 min-w-0"
                  />
                  <input
                    type="number"
                    value={ing.amount}
                    onChange={e => updateIngredientField(ing.id, 'amount', Number(e.target.value))}
                    className="w-16 text-center bg-white border border-gray-300 rounded px-1 py-1 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <select
                    value={ing.unit}
                    onChange={e => updateIngredientField(ing.id, 'unit', e.target.value)}
                    className="w-14 bg-white border border-gray-300 rounded px-1 py-1 text-xs text-gray-600 focus:outline-none"
                  >
                    <option value="г">г</option>
                    <option value="мл">мл</option>
                    <option value="шт">шт</option>
                    <option value="кг">кг</option>
                    <option value="л">л</option>
                  </select>
                  <div className="flex items-center gap-1 w-20">
                    <input
                      type="number"
                      value={ing.cost}
                      onChange={e => updateIngredientField(ing.id, 'cost', Number(e.target.value))}
                      className="w-14 text-center bg-white border border-gray-300 rounded px-1 py-1 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <span className="text-xs text-gray-400">₸</span>
                  </div>
                  <button
                    onClick={() => deleteIngredient(ing.id)}
                    className="text-gray-400 hover:text-red-500 p-0.5 flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}

              {/* New ingredients */}
              {newIngredients.map((ing, idx) => (
                <div key={`new-${idx}`} className="flex items-center gap-2 bg-blue-50/50 border border-blue-100 rounded-lg px-3 py-2">
                  <input
                    type="text"
                    value={ing.name}
                    onChange={e => updateNewIngredient(idx, 'name', e.target.value)}
                    placeholder="Название"
                    className="flex-1 bg-transparent border-0 text-sm text-gray-800 placeholder-gray-400 focus:outline-none min-w-0"
                  />
                  <input
                    type="number"
                    value={ing.amount}
                    onChange={e => updateNewIngredient(idx, 'amount', e.target.value)}
                    placeholder="0"
                    className="w-16 text-center bg-white border border-gray-300 rounded px-1 py-1 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <select
                    value={ing.unit}
                    onChange={e => updateNewIngredient(idx, 'unit', e.target.value)}
                    className="w-14 bg-white border border-gray-300 rounded px-1 py-1 text-xs text-gray-600 focus:outline-none"
                  >
                    <option value="г">г</option>
                    <option value="мл">мл</option>
                    <option value="шт">шт</option>
                    <option value="кг">кг</option>
                    <option value="л">л</option>
                  </select>
                  <div className="flex items-center gap-1 w-20">
                    <input
                      type="number"
                      value={ing.cost}
                      onChange={e => updateNewIngredient(idx, 'cost', e.target.value)}
                      placeholder="0"
                      className="w-14 text-center bg-white border border-gray-300 rounded px-1 py-1 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <span className="text-xs text-gray-400">₸</span>
                  </div>
                  <button
                    onClick={() => removeNewIngredient(idx)}
                    className="text-gray-400 hover:text-red-500 p-0.5 flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {(editIngredients.length > 0 || newIngredients.length > 0) && (
              <div className="mt-2 text-xs text-gray-500">
                Сумма ингредиентов: <span className="font-semibold text-gray-700">{totalCost} ₸</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-between items-center pt-4 border-t border-gray-100">
            <button
              onClick={onClose}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-2.5 px-6 rounded-lg transition-colors text-sm"
            >
              Отмена
            </button>
            {allowEdit && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-2.5 px-8 rounded-lg transition-colors text-sm"
              >
                {saving ? 'Сохранение...' : 'Сохранить'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Add Recipe Modal ───────────────────────────────────────────
function AddRecipeModal({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Основное');
  const [cost, setCost] = useState('');
  const [price, setPrice] = useState('');
  const [cookTime, setCookTime] = useState('25');
  const [weight, setWeight] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [ingredients, setIngredients] = useState<{ name: string; amount: string; unit: string; cost: string }[]>([
    { name: '', amount: '', unit: 'г', cost: '' },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const categories = ['Основное', 'Паста', 'Салаты', 'Супы', 'Пицца', 'Десерты', 'Напитки', 'Закуски'];

  const addIngredientRow = () => {
    setIngredients([...ingredients, { name: '', amount: '', unit: 'г', cost: '' }]);
  };

  const updateIngredient = (index: number, field: string, value: string) => {
    const updated = [...ingredients];
    (updated[index] as any)[field] = value;
    setIngredients(updated);
  };

  const removeIngredient = (index: number) => {
    if (ingredients.length <= 1) return;
    setIngredients(ingredients.filter((_, i) => i !== index));
  };

  const totalCost = ingredients.reduce((sum, ing) => {
    return sum + (Number(ing.cost) || 0);
  }, 0);

  const margin = Number(price) > 0 ? (((Number(price) - (Number(cost) || totalCost)) / Number(price)) * 100).toFixed(1) : '0';

  const handleSave = async () => {
    if (!name.trim()) { setError('Введите название блюда'); return; }
    if (!price) { setError('Введите цену продажи'); return; }
    setError('');
    setSaving(true);

    try {
      const recipeCost = Number(cost) || Math.round(totalCost);
      const recipeMargin = Number(price) > 0 ? Number((((Number(price) - recipeCost) / Number(price)) * 100).toFixed(1)) : 0;

      const res = await fetch('/api/recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category,
          cost: recipeCost,
          price: Number(price),
          cook_time: Number(cookTime) || 25,
          margin: recipeMargin,
          image_url: imageUrl.trim(),
          weight: weight.trim(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        // Add ingredients if any valid ones exist
        const validIngredients = ingredients.filter(ing => ing.name.trim() && Number(ing.amount) > 0);
        if (validIngredients.length > 0 && data.id) {
          for (const ing of validIngredients) {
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
        }
        onSave();
      } else {
        setError('Ошибка сохранения');
      }
    } catch {
      setError('Ошибка соединения');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="p-6">
          {/* Header */}
          <div className="flex justify-between items-start mb-5">
            <h2 className="text-xl font-bold text-gray-900">Новое блюдо</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg mb-4 text-sm">{error}</div>
          )}

          {/* Name */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Название блюда *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Например: Цезарь с курицей"
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Category + Cook time row */}
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Категория</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Время приготовления (мин)</label>
              <input
                type="number"
                value={cookTime}
                onChange={e => setCookTime(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Price + Cost + Weight row */}
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Цена продажи ₸ *</label>
              <input
                type="number"
                value={price}
                onChange={e => setPrice(e.target.value)}
                placeholder="3000"
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Себестоимость ₸</label>
              <input
                type="number"
                value={cost}
                onChange={e => setCost(e.target.value)}
                placeholder={totalCost > 0 ? String(Math.round(totalCost)) : '1000'}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Выход/Вес</label>
              <input
                type="text"
                value={weight}
                onChange={e => setWeight(e.target.value)}
                placeholder="1 порция (300г)"
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Image Upload */}
          <ImageUploader value={imageUrl} onChange={setImageUrl} />

          {/* Ingredients */}
          <div className="mb-5">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-900">Ингредиенты</h3>
              <button
                onClick={addIngredientRow}
                className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Добавить
              </button>
            </div>
            <div className="space-y-2">
              {ingredients.map((ing, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={ing.name}
                    onChange={e => updateIngredient(idx, 'name', e.target.value)}
                    placeholder="Название"
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="number"
                    value={ing.amount}
                    onChange={e => updateIngredient(idx, 'amount', e.target.value)}
                    placeholder="Кол-во"
                    className="w-20 border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <select
                    value={ing.unit}
                    onChange={e => updateIngredient(idx, 'unit', e.target.value)}
                    className="w-16 border border-gray-300 rounded-lg px-2 py-2 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="г">г</option>
                    <option value="мл">мл</option>
                    <option value="шт">шт</option>
                    <option value="кг">кг</option>
                    <option value="л">л</option>
                  </select>
                  <input
                    type="number"
                    value={ing.cost}
                    onChange={e => updateIngredient(idx, 'cost', e.target.value)}
                    placeholder="₸"
                    className="w-20 border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={() => removeIngredient(idx)}
                    className="text-gray-400 hover:text-red-500 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            {totalCost > 0 && (
              <div className="mt-2 text-sm text-gray-500">
                Сумма ингредиентов: <span className="font-semibold text-gray-700">{Math.round(totalCost)} ₸</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-between items-center pt-4 border-t border-gray-100">
            <span className="text-green-600 font-bold text-lg">Маржа: {margin}%</span>
            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-2.5 px-6 rounded-lg transition-colors"
              >
                Отмена
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-2.5 px-8 rounded-lg transition-colors"
              >
                {saving ? 'Сохранение...' : 'Сохранить'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Catalog Modal ─────────────────────────────────────────────
function CatalogModal({ onClose, onAddRecipe, adding }: {
  onClose: () => void;
  onAddRecipe: (recipe: any) => Promise<void>;
  adding: string | null;
}) {
  const [catalog, setCatalog] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/config/catalog-recipes')
      .then(r => r.ok ? r.json() : [])
      .then(setCatalog)
      .catch(() => {});
  }, []);

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-5 flex justify-between items-center z-10">
          <h2 className="text-2xl font-bold text-gray-900">Каталог рецептов</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {catalog.map(recipe => (
              <div key={recipe.name} className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow">
                {recipe.image_url && (
                  <img src={recipe.image_url} alt={recipe.name} className="w-full h-36 object-cover" />
                )}
                <div className="p-4">
                  <h3 className="font-bold text-gray-900 mb-1 text-sm">{recipe.name}</h3>
                  <p className="text-xs text-gray-500 mb-3">{recipe.cuisine}</p>
                  <div className="flex justify-between text-xs mb-3">
                    <span className="text-gray-500">{recipe.cost}₸</span>
                    <span className="font-semibold text-blue-600">{recipe.price}₸</span>
                  </div>
                  <button
                    onClick={() => onAddRecipe(recipe)}
                    disabled={adding === recipe.name}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-2 px-4 rounded-lg text-sm transition-colors"
                  >
                    {adding === recipe.name ? 'Добавление...' : 'Добавить'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────
export default function RecipesPage() {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<number | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showCost = canViewCost(user);
  const allowEdit = canEditRecipes(user);
  const allowPriceEdit = canEditPrice(user);

  useEffect(() => { fetchRecipes(); }, []);

  const fetchRecipes = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/recipes');
      if (res.ok) {
        const data = await res.json();
        setRecipes(data.map((r: any) => ({
          ...r,
          category: r.category || '',
          margin: r.margin || (r.price && r.cost ? Number((((r.price - r.cost) / r.price) * 100).toFixed(1)) : 0),
          cook_time: r.cook_time || 25,
          image_url: r.image_url || '',
          weight: r.weight || '',
        })));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadFromCatalog = async () => {
    setBulkLoading(true);
    try {
      const res = await fetch('/api/recipes/load-from-catalog', { method: 'POST', credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setToast({ message: `${data.loaded} рецептов загружено`, type: 'success' });
        await fetchRecipes();
      } else {
        setToast({ message: 'Ошибка загрузки рецептов', type: 'error' });
      }
    } catch {
      setToast({ message: 'Ошибка соединения', type: 'error' });
    } finally {
      setBulkLoading(false);
    }
  };

  const addRecipe = async (recipe: any) => {
    try {
      setAdding(recipe.name);
      const res = await fetch('/api/recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: recipe.name,
          category: recipe.category || recipe.cuisine || '',
          cost: recipe.cost,
          price: recipe.price,
          cook_time: recipe.cook_time || 25,
          image_url: recipe.image_url || '',
        }),
      });
      if (res.ok) {
        await fetchRecipes();
        setShowCatalog(false);
        setToast({ message: `${recipe.name} добавлен`, type: 'success' });
      }
    } catch {
      setToast({ message: 'Ошибка добавления', type: 'error' });
    } finally {
      setAdding(null);
    }
  };

  const filtered = search
    ? recipes.filter(r => r.name.toLowerCase().includes(search.toLowerCase()))
    : recipes;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600">Загрузка рецептов...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Рецепты и меню</h1>
            <p className="text-gray-500 mt-1">
              {recipes.length > 0 ? `${recipes.length} блюд` : 'Загрузите рецепты для начала работы'}
            </p>
          </div>
          {recipes.length > 0 && allowEdit && (
            <button
              onClick={() => setShowAddRecipe(true)}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-5 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Добавить блюдо
            </button>
          )}
        </div>

        {recipes.length === 0 ? (
          <EmptyState onLoadRecipes={loadFromCatalog} onOpenCatalog={() => setShowCatalog(true)} loading={bulkLoading} />
        ) : (
          <>
            {/* Search */}
            <div className="relative mb-6 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Поиск..."
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {filtered.map(recipe => (
                <RecipeCard key={recipe.id} recipe={recipe} onClick={() => setSelectedRecipe(recipe.id)} showCost={showCost} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <RecipeDetailModal
          recipeId={selectedRecipe}
          onClose={() => setSelectedRecipe(null)}
          onUpdate={() => fetchRecipes()}
        />
      )}

      {/* Add Recipe Modal */}
      {showAddRecipe && (
        <AddRecipeModal
          onClose={() => setShowAddRecipe(false)}
          onSave={() => { setShowAddRecipe(false); fetchRecipes(); setToast({ message: 'Блюдо добавлено', type: 'success' }); }}
        />
      )}

      {/* Catalog Modal */}
      {showCatalog && (
        <CatalogModal onClose={() => setShowCatalog(false)} onAddRecipe={addRecipe} adding={adding} />
      )}
    </div>
  );
}
