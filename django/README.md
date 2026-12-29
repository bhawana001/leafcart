# Leafcart

A small plant shop built with Django, SQLite and server-rendered HTML.

## Run it

Needs Python 3.12 or later.

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Open http://localhost:8000.

Data is stored in `db.sqlite3`. Delete that file and run `migrate` again to start over.

## Demo account

- Email: `demo@leafcart.example`
- Password: `greenhouse`

The promo code `WELCOME10` takes 10% off.
