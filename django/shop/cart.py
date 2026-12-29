from .models import Product

PROMO_CODES = {"WELCOME10": 10}
MAX_QUANTITY = 20


def quantities(request):
    return request.session.setdefault("cart", {})


def add(request, product):
    cart = quantities(request)
    key = str(product.pk)
    cart[key] = min(cart.get(key, 0) + 1, MAX_QUANTITY)
    request.session.modified = True


def set_quantity(request, product_id, quantity):
    cart = quantities(request)
    if str(product_id) in cart:
        cart[str(product_id)] = quantity
        request.session.modified = True


def remove(request, product_id):
    quantities(request).pop(str(product_id), None)
    request.session.modified = True


def clear(request):
    request.session["cart"] = {}
    request.session["promo"] = None


def summary(request):
    cart = request.session.get("cart", {})
    promo = request.session.get("promo")
    found = Product.objects.in_bulk([int(key) for key in cart])
    items = [
        {"product": found[int(key)], "quantity": quantity, "total": found[int(key)].price * quantity}
        for key, quantity in cart.items()
        if int(key) in found
    ]
    subtotal = sum(item["total"] for item in items)
    discount = (subtotal * PROMO_CODES.get(promo, 0) + 50) // 100
    return {
        "items": items,
        "count": sum(item["quantity"] for item in items),
        "subtotal": subtotal,
        "promo": promo,
        "discount": discount,
        "total": subtotal - discount,
    }


def context(request):
    return {"cart": summary(request)}
