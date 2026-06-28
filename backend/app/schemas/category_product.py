from pydantic import BaseModel, field_validator
from typing import List, Optional
from uuid import UUID

class CategoryBase(BaseModel):
    name: str
    slug: str
    icon_url: Optional[str] = None
    is_active: bool = True
    parent_id: Optional[UUID] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryRead(CategoryBase):
    id: UUID
    model_config = {
        "from_attributes": True
    }

class CategoryDropdownResponse(BaseModel):
    id: UUID
    name: str

    model_config = {
        "from_attributes": True
    }

class Category(CategoryRead):
    children: List["Category"] = []

    @field_validator("children", mode="before")
    @classmethod
    def validate_children(cls, v):
        return v if v is not None else []

    model_config = {
        "from_attributes": True
    }

class ProductBase(BaseModel):
    name: str
    category_id: UUID
    description: Optional[str] = None
    base_unit: str
    is_biddable: bool = True
    attributes_template: Optional[dict] = None

class ProductCreate(ProductBase):
    pass

class Product(ProductBase):
    id: UUID
    category: Optional[CategoryRead] = None

    model_config = {
        "from_attributes": True
    }

# For tree response
Category.update_forward_refs()
