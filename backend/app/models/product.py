from sqlalchemy import Column, String, Text, Boolean, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.session import Base

class Product(Base):
    __tablename__ = "products"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id"), nullable=False)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    base_unit = Column(String, nullable=False) # kg, quintal, crate, acre, etc.
    is_biddable = Column(Boolean, default=True)
    attributes_template = Column(JSONB, server_default='{}') # Grading/Quality templates
    specifications = Column(JSONB, server_default='{}') # Default crop attributes
    
    # Relationships
    category = relationship("Category", back_populates="products")
    listings = relationship("Listing", back_populates="product")

    def __repr__(self):
        return f"<Product(name='{self.name}', category_id='{self.category_id}')>"
