from sqlalchemy import create_engine, text
import uuid

engine = create_engine('postgresql://postgres:Vaman%40cropManagement10_Db@165.232.191.155:5432/cropmanagement')
with engine.connect() as conn:
    test_mobile = '+919999999999'
    test_email = 'test_transporter@example.com'
    
    # Check if exists
    result = conn.execute(text(f"SELECT id FROM users WHERE mobile_number = '{test_mobile}'"))
    existing = result.fetchone()
    
    if existing:
        conn.execute(text(f"UPDATE users SET roles = ARRAY['transporter']::varchar[] WHERE mobile_number = '{test_mobile}'"))
        conn.commit()
        print('Updated existing test user.')
    else:
        new_id = str(uuid.uuid4())
        conn.execute(text(f"""
            INSERT INTO users (mobile_number, email, hashed_password, roles, created_at) 
            VALUES ('{test_mobile}', '{test_email}', 'dummyhash', ARRAY['transporter']::user_role[], NOW())
        """))
        conn.commit()
        print('Created new test user.')
