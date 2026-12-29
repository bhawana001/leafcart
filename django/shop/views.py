from django.contrib import messages
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from . import cart
from .forms import CheckoutForm, LoginForm, QuantityForm, SignupForm
from .models import Order, OrderLine, Product

CATEGORIES = ["Indoor", "Outdoor", "Herbs", "Accessories"]


def shop(request):
    query = request.GET.get("q", "").strip()
    category = request.GET.get("category", "")
    products = Product.objects.filter(name__icontains=query)
    if category:
        products = products.filter(category=category)
    return render(
        request,
        "shop/shop.html",
        {"products": products, "categories": CATEGORIES, "query": query, "category": category},
    )


def after_sign_in(request):
    target = request.GET.get("next")
    return redirect(target if target in ("/checkout/", "/orders/") else "shop")


def signup_view(request):
    form = SignupForm(request.POST or None)
    if form.is_valid():
        email = form.cleaned_data["email"]
        user = User.objects.create_user(email, email, form.cleaned_data["password"])
        login(request, user)
        return after_sign_in(request)
    return render(request, "shop/account.html", {"form": form, "title": "Sign up"})


def login_view(request):
    form = LoginForm(request.POST or None)
    if form.is_valid():
        user = authenticate(
            request,
            username=form.cleaned_data["email"].lower(),
            password=form.cleaned_data["password"],
        )
        if user:
            login(request, user)
            return after_sign_in(request)
        form.add_error(None, "Email or password is incorrect.")
    return render(request, "shop/account.html", {"form": form, "title": "Log in"})


@require_POST
def logout_view(request):
    logout(request)
    return redirect("shop")


def cart_view(request):
    return render(request, "shop/cart.html")


@require_POST
def cart_add(request, product_id):
    product = get_object_or_404(Product, pk=product_id, in_stock=True)
    cart.add(request, product)
    messages.success(request, f"{product.name} added to cart.")
    return redirect("shop")


@require_POST
def cart_update(request, product_id):
    form = QuantityForm(request.POST)
    if form.is_valid():
        cart.set_quantity(request, product_id, form.cleaned_data["quantity"])
    else:
        messages.error(request, "Quantity must be between 1 and 20.")
    return redirect("cart")


@require_POST
def cart_remove(request, product_id):
    cart.remove(request, product_id)
    return redirect("cart")


@require_POST
def cart_promo(request):
    code = request.POST.get("code", "").strip().upper()
    if code in cart.PROMO_CODES:
        request.session["promo"] = code
    else:
        messages.error(request, "This promo code is not valid.")
    return redirect("cart")


@login_required
def checkout(request):
    form = CheckoutForm(request.POST or None)
    summary = cart.summary(request)
    if summary["items"] and form.is_valid():
        with transaction.atomic():
            order = Order.objects.create(
                user=request.user,
                discount=summary["discount"],
                total=summary["total"],
                **form.cleaned_data,
            )
            OrderLine.objects.bulk_create(
                OrderLine(
                    order=order,
                    name=item["product"].name,
                    price=item["product"].price,
                    quantity=item["quantity"],
                )
                for item in summary["items"]
            )
        cart.clear(request)
        return redirect("order", order_id=order.pk)
    return render(request, "shop/checkout.html", {"form": form})


@login_required
def orders(request):
    return render(request, "shop/orders.html", {"orders": request.user.orders.all()})


@login_required
def order_detail(request, order_id):
    order = get_object_or_404(request.user.orders, pk=order_id)
    return render(request, "shop/order.html", {"order": order})


@login_required
def order_status(request, order_id):
    order = get_object_or_404(request.user.orders, pk=order_id)
    return HttpResponse(order.status, content_type="text/plain")


@login_required
@require_POST
def order_cancel(request, order_id):
    order = get_object_or_404(request.user.orders, pk=order_id)
    order.cancelled = True
    order.save(update_fields=["cancelled"])
    return redirect("order", order_id=order.pk)
