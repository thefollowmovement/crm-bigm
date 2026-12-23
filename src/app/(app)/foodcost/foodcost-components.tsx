"use client";

import { useActionState, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ActionState } from "@/lib/actions/safe-action";

import {
  createIngredientAction,
  createMenuAction,
  createRecipeAction,
  deleteMenuAction,
  removeMenuItemAction,
  removeRecipeItemAction,
  setMenuItemAction,
  setMenuSalePriceAction,
  setPriceAction,
  setRecipeItemAction,
  setSalePriceAction,
  toggleIngredientAction,
} from "./actions";

type Option = { id: string; label: string };

function useToasted(state: ActionState, onSuccess?: () => void) {
  useEffect(() => {
    if (state.error) toast.error(state.error);
    if (state.success) {
      toast.success(state.success);
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}

export const UNIT_LABELS: Record<string, string> = {
  KG: "kg (saisie en g)",
  L: "l (saisie en ml)",
  PIECE: "pièce",
  COLIS: "colis",
};

export function IngredientDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createIngredientAction,
    {}
  );
  useToasted(state, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="new-ingredient-button">
          <Plus /> Ingrédient
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouvel ingrédient</DialogTitle>
          <DialogDescription>
            Les tarifs se saisissent ensuite par dépôt (ils varient par zone).
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ingredient-name">Nom</Label>
            <Input id="ingredient-name" name="name" required />
          </div>
          <div className="space-y-1.5">
            <Label>Unité de base</Label>
            <Select name="unit" defaultValue="KG">
              <SelectTrigger data-testid="ingredient-unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(UNIT_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={pending}
            data-testid="ingredient-submit"
          >
            {pending ? "Création…" : "Créer l'ingrédient"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PriceDialog({
  ingredients,
  depots,
  canCreateDepot,
}: {
  ingredients: Option[];
  depots: Option[];
  // création de dépôt à la volée (nécessite purchase:write, vérifié serveur)
  canCreateDepot: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [depotChoice, setDepotChoice] = useState<string>("");
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    setPriceAction,
    {}
  );
  useToasted(state, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" data-testid="new-price-button">
          <Plus /> Tarif
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouveau tarif</DialogTitle>
          <DialogDescription>
            €/kg, €/l ou €/pièce selon l&apos;unité — historisé par date
            d&apos;effet, l&apos;ancien tarif est conservé.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Ingrédient</Label>
            <Select name="ingredientId" required>
              <SelectTrigger data-testid="price-ingredient-select">
                <SelectValue placeholder="Choisir…" />
              </SelectTrigger>
              <SelectContent>
                {ingredients.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Dépôt</Label>
              <Select
                name="depotId"
                required
                value={depotChoice || undefined}
                onValueChange={setDepotChoice}
              >
                <SelectTrigger data-testid="price-depot-select">
                  <SelectValue placeholder="Choisir…" />
                </SelectTrigger>
                <SelectContent>
                  {depots.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.label}
                    </SelectItem>
                  ))}
                  {canCreateDepot ? (
                    <SelectItem value="NOUVEAU" data-testid="depot-option-new">
                      + Créer un dépôt…
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="price-value">Tarif unitaire (€) ou du colis</Label>
              <Input
                id="price-value"
                name="pricePerUnit"
                required
                inputMode="decimal"
                placeholder="8,4500"
              />
            </div>
          </div>
          {depotChoice === "NOUVEAU" ? (
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-dashed p-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-depot-code">Code du dépôt</Label>
                <Input
                  id="new-depot-code"
                  name="newDepotCode"
                  required
                  placeholder="DPS-EST"
                  data-testid="new-depot-code"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-depot-name">Nom du dépôt</Label>
                <Input
                  id="new-depot-name"
                  name="newDepotName"
                  required
                  placeholder="DPS Strasbourg"
                  data-testid="new-depot-name"
                />
              </div>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="price-date">Date d&apos;effet</Label>
            <Input id="price-date" name="effectiveDate" type="date" required />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={pending}
            data-testid="price-submit"
          >
            {pending ? "Enregistrement…" : "Enregistrer le tarif"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ToggleIngredientButton({
  id,
  isActive,
}: {
  id: string;
  isActive: boolean;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    toggleIngredientAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="isActive" value={isActive ? "false" : "true"} />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        {isActive ? "Désactiver" : "Réactiver"}
      </Button>
    </form>
  );
}

export function CreateRecipeForm({ products }: { products: Option[] }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createRecipeAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="space-y-1.5">
        <Label>Produit sans recette</Label>
        <Select name="productId" required>
          <SelectTrigger className="w-72" data-testid="recipe-product-select">
            <SelectValue placeholder="Choisir…" />
          </SelectTrigger>
          <SelectContent>
            {products.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={pending} data-testid="recipe-create">
        <Plus /> Créer la recette
      </Button>
    </form>
  );
}

export function RecipeItemForm({
  recipeId,
  ingredients,
}: {
  recipeId: string;
  ingredients: { id: string; label: string; unit: string }[];
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    setRecipeItemAction,
    {}
  );
  useToasted(state);
  const [ingredientId, setIngredientId] = useState<string>("");
  const unit = ingredients.find((i) => i.id === ingredientId)?.unit;

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="recipeId" value={recipeId} />
      <div className="space-y-1.5">
        <Label>Ingrédient</Label>
        <Select name="ingredientId" value={ingredientId} onValueChange={setIngredientId}>
          <SelectTrigger className="w-56" data-testid="item-ingredient-select">
            <SelectValue placeholder="Choisir…" />
          </SelectTrigger>
          <SelectContent>
            {ingredients.map((i) => (
              <SelectItem key={i.id} value={i.id}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`qty-${recipeId}`}>
          Quantité{" "}
          {unit === "KG" ? "(g)" : unit === "L" ? "(ml)" : unit === "PIECE" ? "(pièces)" : unit === "COLIS" ? "(colis)" : ""}
        </Label>
        <Input
          id={`qty-${recipeId}`}
          name="rawQuantity"
          required
          inputMode="decimal"
          className="w-28"
          placeholder={unit === "PIECE" || unit === "COLIS" ? "1" : "150"}
          data-testid="item-quantity"
        />
      </div>
      <Button type="submit" variant="outline" disabled={pending} data-testid="item-submit">
        Ajouter
      </Button>
    </form>
  );
}

export function RemoveRecipeItemButton({ itemId }: { itemId: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    removeRecipeItemAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="itemId" value={itemId} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={pending}
        aria-label="Retirer l'ingrédient"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}

// ── Menus / formules ─────────────────────────────────────────────

export function CreateMenuForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createMenuAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="space-y-1.5">
        <Label htmlFor="new-menu-name">Nouveau menu</Label>
        <Input
          id="new-menu-name"
          name="name"
          required
          placeholder="Menu Burger Classic"
          className="w-64"
          data-testid="new-menu-name"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="new-menu-price">Prix de vente HT (€)</Label>
        <Input
          id="new-menu-price"
          name="salePriceHT"
          inputMode="decimal"
          placeholder="12,50"
          className="w-32"
          data-testid="new-menu-price"
        />
      </div>
      <Button type="submit" disabled={pending} data-testid="new-menu-submit">
        <Plus /> Créer le menu
      </Button>
    </form>
  );
}

export function MenuItemForm({
  menuId,
  products,
  ingredients,
}: {
  menuId: string;
  products: Option[];
  ingredients: { id: string; label: string; unit: string }[];
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    setMenuItemAction,
    {}
  );
  useToasted(state);
  const [component, setComponent] = useState<string>("");
  const selectedIngredient = component.startsWith("i:")
    ? ingredients.find((i) => i.id === component.slice(2))
    : undefined;
  const qtyHint = component.startsWith("p:")
    ? "(unités)"
    : selectedIngredient
      ? selectedIngredient.unit === "KG"
        ? "(g)"
        : selectedIngredient.unit === "L"
          ? "(ml)"
          : selectedIngredient.unit === "COLIS"
            ? "(colis)"
            : "(pièces)"
      : "";

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="menuId" value={menuId} />
      <div className="space-y-1.5">
        <Label>Composant</Label>
        <Select name="component" value={component} onValueChange={setComponent}>
          <SelectTrigger className="w-72" data-testid="menu-item-select">
            <SelectValue placeholder="Produit ou emballage…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Produits</SelectLabel>
              {products.map((p) => (
                <SelectItem key={p.id} value={`p:${p.id}`}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>Emballages &amp; ingrédients directs</SelectLabel>
              {ingredients.map((i) => (
                <SelectItem key={i.id} value={`i:${i.id}`}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`menu-qty-${menuId}`}>Quantité {qtyHint}</Label>
        <Input
          id={`menu-qty-${menuId}`}
          name="rawQuantity"
          required
          inputMode="decimal"
          className="w-28"
          placeholder="1"
          data-testid="menu-item-qty"
        />
      </div>
      <Button
        type="submit"
        variant="outline"
        disabled={pending}
        data-testid="menu-item-add"
      >
        Ajouter
      </Button>
    </form>
  );
}

export function RemoveMenuItemButton({ itemId }: { itemId: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    removeMenuItemAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="itemId" value={itemId} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={pending}
        aria-label="Retirer du menu"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}

export function MenuSalePriceForm({
  menuId,
  salePriceHT,
}: {
  menuId: string;
  salePriceHT: string | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    setMenuSalePriceAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="flex items-center gap-1">
      <input type="hidden" name="menuId" value={menuId} />
      <Input
        name="salePriceHT"
        defaultValue={salePriceHT ?? ""}
        inputMode="decimal"
        className="w-24 text-right"
        placeholder="12,50"
        aria-label="Prix de vente HT du menu"
        data-testid="menu-price-input"
      />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        OK
      </Button>
    </form>
  );
}

export function DeleteMenuButton({ menuId }: { menuId: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    deleteMenuAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="menuId" value={menuId} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={pending}
        aria-label="Supprimer le menu"
        data-testid="menu-delete"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}

export function SalePriceForm({
  productId,
  salePriceHT,
}: {
  productId: string;
  salePriceHT: string | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    setSalePriceAction,
    {}
  );
  useToasted(state);
  return (
    <form action={formAction} className="flex items-center gap-1">
      <input type="hidden" name="productId" value={productId} />
      <Input
        name="salePriceHT"
        defaultValue={salePriceHT ?? ""}
        inputMode="decimal"
        className="w-24 text-right"
        placeholder="9,50"
        aria-label="Prix de vente HT"
      />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        OK
      </Button>
    </form>
  );
}
