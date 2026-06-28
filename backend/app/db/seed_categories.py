import sys
from pathlib import Path

# Add backend to sys.path
backend_path = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(backend_path))

from app.db.session import SessionLocal
from app.models.category import Category
from app.models.product import Product

DATA = {
    "Fresh Produce": {
        "Vegetables": ["Tomato", "Okra", "Brinjal", "Chilli", "Onion", "Potato"],
        "Leafy Greens": ["Spinach", "Coriander", "Fenugreek", "Lettuce"],
        "Fruits": ["Mango", "Guava", "Banana", "Papaya", "Lemon"],
        "Herbs": ["Mint", "Basil", "Curry Leaves"]
    },
    "Pulses, Grains & Oilseeds": {
        "Pulses": ["Chickpea", "Green Gram", "Black Gram", "Pigeon Pea"],
        "Cereals": ["Rice", "Wheat", "Maize", "Sorghum"],
        "Oilseeds": ["Groundnut", "Sesame", "Sunflower", "Mustard"]
    },
    "Plantation & Orchard Crops": {
        "Fruit Trees": ["Mango", "Guava", "Jackfruit", "Custard Apple"],
        "Plantation": ["Coconut", "Arecanut"],
        "Dry Fruits": ["Tamarind", "Cashew"]
    },
    "Processed / Value-Added Products": {
        "Oils": ["Groundnut oil", "Sesame oil"],
        "Powders": ["Turmeric", "Chilli"],
        "Dried Produce": ["Dehydrated vegetables"],
        "Pickles / Jams": ["Mango pickle", "Guava jam"]
    },
    "Seeds, Plants & Nursery": {
        "Vegetable Seeds": ["Hybrid", "Open pollinated"],
        "Saplings": ["Mango", "Guava", "Lemon"],
        "Seedlings": ["Tray plants"],
        "Grafting Material": ["Rootstocks"]
    },
    "Inputs & Farm Supplies": {
        "Fertilizers": ["Organic", "Chemical"],
        "Bio Inputs": ["PGPR", "Trichoderma"],
        "Compost": ["Vermicompost"],
        "Crop Protection": ["Fungicides", "Insecticides"]
    },
    "Machinery & Equipment": {
        "Heavy": ["Tractors", "Harvesters"],
        "Implements": ["Rotavator", "Cultivator"],
        "Irrigation": ["Drip", "Sprinklers"],
        "Sprayers": ["Manual", "Drone"]
    },
    "Land & Infrastructure": {
        "Agricultural Land": ["Sale", "Lease"],
        "Orchards": ["Lease"],
        "Warehouses": ["Godown"],
        "Cold Storage": ["Rental"],
        "Packing Sheds": ["Rental"]
    },
    "Services": {
        "Farm Operations": ["Ploughing", "Harvesting"],
        "Drone": ["Spraying"],
        "Labour": ["Daily", "Contract"],
        "Transport": ["Produce logistics"],
        "Consulting": ["Crop planning"]
    }
}

def seed():
    db = SessionLocal()
    try:
        for cat_name, subcategories in DATA.items():
            # Create parent category
            slug = cat_name.lower().replace(" ", "-").replace(",", "").replace("&", "and")
            cat = db.query(Category).filter(Category.slug == slug).first()
            if not cat:
                cat = Category(name=cat_name, slug=slug)
                db.add(cat)
                db.flush()
            
            for subcat_name, products in subcategories.items():
                sub_slug = f"{slug}-{subcat_name.lower().replace(' ', '-').replace('/', '-')}"
                subcat = db.query(Category).filter(Category.slug == sub_slug).first()
                if not subcat:
                    subcat = Category(name=subcat_name, slug=sub_slug, parent_id=cat.id)
                    db.add(subcat)
                    db.flush()
                
                for prod_name in products:
                    prod = db.query(Product).filter(Product.name == prod_name, Product.category_id == subcat.id).first()
                    if not prod:
                        # Determine base unit based on category
                        unit = "kg"
                        if "Machinery" in cat_name or "Infrastructure" in cat_name:
                            unit = "unit"
                        elif "Land" in cat_name:
                            unit = "acre"
                        elif "Labour" in subcat_name:
                            unit = "man-day"
                        
                        prod = Product(
                            name=prod_name,
                            category_id=subcat.id,
                            base_unit=unit,
                            is_biddable=True
                        )
                        db.add(prod)
        
        db.commit()
        print("Seeding completed successfully.")
    except Exception as e:
        db.rollback()
        print(f"Error seeding: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed()
