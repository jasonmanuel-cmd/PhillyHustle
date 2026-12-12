import brandingJson from '../config/branding.json';
import menuJson from '../config/menu.json';
import equipmentJson from '../config/equipment.json';
import employeesJson from '../config/employees.json';
import eventsJson from '../config/events.json';
import progressionJson from '../config/progression.json';
import {
  AchievementConfig,
  CustomerTypeConfig,
  EmployeeRoleConfig,
  EquipmentCategoryConfig,
  EquipmentLevelConfig,
  GameEventConfig,
  IngredientConfig,
  MenuItemConfig,
  ProgressionStage,
  SupplierConfig,
} from './types';

export const BRANDING = brandingJson;

export const INGREDIENTS: IngredientConfig[] = menuJson.ingredients;
export const SUPPLIERS: SupplierConfig[] = menuJson.suppliers;
export const MENU_ITEMS: MenuItemConfig[] = menuJson.items as unknown as MenuItemConfig[];
export const MENU_EXTRAS = menuJson.extras;

export const EQUIPMENT_CATEGORIES: EquipmentCategoryConfig[] =
  equipmentJson.categories as EquipmentCategoryConfig[];

export const EMPLOYEE_ROLES: EmployeeRoleConfig[] =
  employeesJson.roles as EmployeeRoleConfig[];

export const GAME_EVENTS: GameEventConfig[] = eventsJson.events as GameEventConfig[];

export const STAGES: ProgressionStage[] = progressionJson.stages;
export const CUSTOMER_TYPES: CustomerTypeConfig[] = progressionJson.customerTypes;
export const NAMED_REGULARS = progressionJson.namedRegulars;
export const ACHIEVEMENTS: AchievementConfig[] = progressionJson.achievements;

export function getMenuItemById(id: string): MenuItemConfig | undefined {
  return MENU_ITEMS.find((m) => m.id === id);
}

export function getIngredientById(id: string): IngredientConfig | undefined {
  return INGREDIENTS.find((i) => i.id === id);
}

export function getSupplierById(id: string): SupplierConfig {
  return SUPPLIERS.find((s) => s.id === id) ?? SUPPLIERS[0];
}

export function getEquipmentLevelConfig(
  categoryId: string,
  level: number
): EquipmentLevelConfig {
  const cat = EQUIPMENT_CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) {
    return { level: 1, name: 'Standard', cost: 0, unlockStage: 1, visualTier: 1 };
  }
  return cat.levels.find((l) => l.level === level) ?? cat.levels[0];
}
