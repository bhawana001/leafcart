from django.contrib.auth.hashers import make_password
from django.db import migrations

PRODUCTS = [
    ("Monstera Deliciosa", "Indoor", 3400, True),
    ("Snake Plant", "Indoor", 2200, True),
    ("Golden Pothos", "Indoor", 1450, True),
    ("Lavender", "Outdoor", 950, True),
    ("Olive Tree", "Outdoor", 5800, False),
    ("Rosemary", "Herbs", 650, True),
    ("Basil", "Herbs", 425, True),
    ("Terracotta Pot", "Accessories", 1200, True),
]


def load(apps, schema_editor):
    Product = apps.get_model("shop", "Product")
    User = apps.get_model("auth", "User")
    for name, category, price, in_stock in PRODUCTS:
        Product.objects.create(name=name, category=category, price=price, in_stock=in_stock)
    email = "demo@leafcart.example"
    User.objects.create(username=email, email=email, password=make_password("greenhouse"))


class Migration(migrations.Migration):
    dependencies = [
        ("shop", "0001_initial"),
        ("auth", "0012_alter_user_first_name_max_length"),
    ]

    operations = [migrations.RunPython(load, migrations.RunPython.noop)]
