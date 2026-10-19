import { CategoryId } from "../../kernel/Ids.ts"
import { Schema } from "effect"
import { Hue } from "./Hue.ts"
import { Name } from "./Name.ts"

export const CategoryName = Name.pipe(Schema.brand("CategoryName"))

export type CategoryName = typeof CategoryName.Type

export const CategoryFields = Schema.Struct({ name: CategoryName, hue: Hue })

export type CategoryFields = typeof CategoryFields.Type

export const Category = Schema.Struct({ id: CategoryId, ...CategoryFields.fields })

export type Category = typeof Category.Type

export class CategoryNotFound extends Schema.TaggedError<CategoryNotFound, { readonly brand: unique symbol }>()(
  "CategoryNotFound",
  { categoryId: CategoryId }
) {
  override get message() {
    return "That category doesn't exist"
  }
}
