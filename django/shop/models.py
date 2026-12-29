from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

CONFIRM_AFTER = timedelta(seconds=5)


class Product(models.Model):
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=50)
    price = models.PositiveIntegerField(help_text="Price in cents")
    in_stock = models.BooleanField(default=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.name


class Order(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="orders")
    discount = models.PositiveIntegerField(default=0)
    total = models.PositiveIntegerField()
    name = models.CharField(max_length=100)
    address = models.CharField(max_length=200)
    postcode = models.CharField(max_length=6)
    delivery_date = models.DateField()
    placed_at = models.DateTimeField(auto_now_add=True)
    cancelled = models.BooleanField(default=False)

    class Meta:
        ordering = ["-id"]

    @property
    def number(self):
        return 1000 + self.pk

    @property
    def status(self):
        if self.cancelled:
            return "Cancelled"
        if timezone.now() - self.placed_at < CONFIRM_AFTER:
            return "Processing"
        return "Confirmed"


class OrderLine(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="lines")
    name = models.CharField(max_length=100)
    price = models.PositiveIntegerField()
    quantity = models.PositiveIntegerField()

    @property
    def total(self):
        return self.price * self.quantity
