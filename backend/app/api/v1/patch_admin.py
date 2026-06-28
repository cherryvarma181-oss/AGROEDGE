import re

file_path = r'd:\vaman\crop_mangement\cropmangement\backend\app\api\v1\admin_router.py'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Add Query import
if "from fastapi import APIRouter" in content and "Query" not in content[:200]:
    content = content.replace("from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException, status, Request", "from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException, status, Request, Query")

def add_pagination(content, func_name, db_model=None):
    # Find function signature
    sig_pattern = re.compile(rf'(def {func_name}\([^)]*\)):')
    match = sig_pattern.search(content)
    if not match: return content
    
    old_sig = match.group(1)
    if "skip: int = Query(" in old_sig: return content # Already has it
    
    # Insert skip and limit
    new_sig = old_sig.replace("db: Session = Depends(get_db),", "skip: int = Query(0, ge=0),\n    limit: int = Query(50, ge=1, le=100),\n    db: Session = Depends(get_db),")
    content = content.replace(old_sig, new_sig)
    
    # Now find the corresponding .all() call and replace it with .offset(skip).limit(limit).all()
    # It usually looks like `query.all()` or `query.order_by(...).all()` or `db.query(...).all()`
    
    if func_name == "get_all_listings":
        content = content.replace("return query.order_by(ListingModel.created_at.desc()).all()", "return query.order_by(ListingModel.created_at.desc()).offset(skip).limit(limit).all()")
    elif func_name == "get_orders_list":
        content = content.replace("orders = query.order_by(Order.created_at.desc()).all()", "orders = query.order_by(Order.created_at.desc()).offset(skip).limit(limit).all()")
    elif func_name == "get_farmers_list":
        content = content.replace("farmers = query.all()", "farmers = query.offset(skip).limit(limit).all()")
    elif func_name == "get_buyers_list":
        content = content.replace("buyers = query.all()", "buyers = query.offset(skip).limit(limit).all()")
    elif func_name == "get_sellers_list":
        content = content.replace("sellers = query.all()", "sellers = query.offset(skip).limit(limit).all()")
    elif func_name == "get_transporters_list":
        content = content.replace("transporters = query.all()", "transporters = query.offset(skip).limit(limit).all()")
    elif func_name == "get_audit_logs":
        content = content.replace("logs = db.query(AdminAuditLog).order_by(AdminAuditLog.timestamp.desc()).all()", "logs = db.query(AdminAuditLog).order_by(AdminAuditLog.timestamp.desc()).offset(skip).limit(limit).all()")
    elif func_name == "get_all_reviews":
        content = content.replace("reviews = query.order_by(Review.created_at.desc()).all()", "reviews = query.order_by(Review.created_at.desc()).offset(skip).limit(limit).all()")

    return content

content = add_pagination(content, "get_all_listings")
content = add_pagination(content, "get_orders_list")
content = add_pagination(content, "get_farmers_list")
content = add_pagination(content, "get_buyers_list")
content = add_pagination(content, "get_sellers_list")
content = add_pagination(content, "get_transporters_list")
content = add_pagination(content, "get_audit_logs")
content = add_pagination(content, "get_all_reviews")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
