package com.nikolat24.geometry.model;

import com.nikolat24.geometry.util.Epsilon;
import java.math.BigDecimal;

public record Point2D(double x, double y) {
  public Point2D {
    Epsilon.requireFinite(x, "x");
    Epsilon.requireFinite(y, "y");
    // Record equality should treat both signs of zero as the same coordinate.
    if (x == 0) x = 0;
    if (y == 0) y = 0;
  }

  public Point2D add(Vector2D v) {
    return new Point2D(x + v.dx(), y + v.dy());
  }

  public Vector2D vectorTo(Point2D other) {
    return new Vector2D(other.x - x, other.y - y);
  }

  /** Signed double area of (this, b, c) using the decimal representation of each coordinate. */
  public BigDecimal signedDoubleArea(Point2D b, Point2D c) {
    BigDecimal ax = BigDecimal.valueOf(x), ay = BigDecimal.valueOf(y);
    BigDecimal bx = BigDecimal.valueOf(b.x).subtract(ax);
    BigDecimal by = BigDecimal.valueOf(b.y).subtract(ay);
    BigDecimal cx = BigDecimal.valueOf(c.x).subtract(ax);
    BigDecimal cy = BigDecimal.valueOf(c.y).subtract(ay);
    return bx.multiply(cy).subtract(by.multiply(cx));
  }

  public double distanceTo(Point2D other) {
    return Math.hypot(other.x - x, other.y - y);
  }

  public Point2D midpoint(Point2D other) {
    return new Point2D(average(x, other.x), average(y, other.y));
  }

  private static double average(double a, double b) {
    double sum = a + b;
    return Double.isFinite(sum) ? sum / 2 : a / 2 + b / 2;
  }

  public Point2D translate(double dx, double dy) {
    return new Point2D(x + dx, y + dy);
  }

  public Point2D scale(double factor) {
    return new Point2D(x * factor, y * factor);
  }

  public Point2D rotate(double radians) {
    double c = Math.cos(radians);
    double s = Math.sin(radians);
    return new Point2D(c * x - s * y, s * x + c * y);
  }

  @Override
  public String toString() {
    return "(" + x + ", " + y + ")";
  }
}
