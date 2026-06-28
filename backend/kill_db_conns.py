from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Vaman%40cropManagement10_Db@165.232.191.155:5432/cropmanagement')
with engine.begin() as conn:
    conn.execute(text("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='cropmanagement' AND pid != pg_backend_pid()"))
print("Done")
