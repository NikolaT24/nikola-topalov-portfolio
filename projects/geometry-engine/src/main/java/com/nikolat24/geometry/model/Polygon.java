package com.nikolat24.geometry.model;

import com.nikolat24.geometry.util.GeometryException;
import java.math.BigDecimal;
import java.math.MathContext;
import java.util.List;

public final class Polygon {
  private final List<Point2D> vertices;
  private final BigDecimal twiceArea;
  private final BigDecimal momentX;
  private final BigDecimal momentY;

  public Polygon(List<Point2D> vertices) {
    if (vertices == null || vertices.size() < 3)
      throw new GeometryException("Polygon needs at least 3 vertices");
    this.vertices = List.copyOf(vertices);

    // Sum each signed triangle and its first moments before rounding. This keeps
    // a decimal line from gaining spurious area when two large products cancel.
    Point2D origin = this.vertices.get(0);
    BigDecimal total = BigDecimal.ZERO, mx = BigDecimal.ZERO, my = BigDecimal.ZERO;
    for (int i = 1; i < this.vertices.size() - 1; i++) {
      Point2D a = this.vertices.get(i), b = this.vertices.get(i + 1);
      BigDecimal cross = origin.signedDoubleArea(a, b);
      total = total.add(cross);
      mx = mx.add(cross.multiply(sum(origin.x(), a.x(), b.x())));
      my = my.add(cross.multiply(sum(origin.y(), a.y(), b.y())));
    }
    twiceArea = total;
    momentX = mx;
    momentY = my;
  }

  private static BigDecimal sum(double a, double b, double c) {
    return BigDecimal.valueOf(a).add(BigDecimal.valueOf(b)).add(BigDecimal.valueOf(c));
  }

  public List<Point2D> vertices() {
    return vertices;
  }

  public double signedArea() {
    return twiceArea.divide(BigDecimal.valueOf(2)).doubleValue();
  }

  public double area() {
    return Math.abs(signedArea());
  }

  public double perimeter() {
    double sum = 0;
    for (int i = 0; i < vertices.size(); i++)
      sum += vertices.get(i).distanceTo(vertices.get((i + 1) % vertices.size()));
    return sum;
  }

  /** Centroid of the filled simple polygon, weighted by signed triangle area. */
  public Point2D centroid() {
    if (twiceArea.signum() == 0)
      throw new GeometryException("A zero-area polygon has no area centroid");
    BigDecimal divisor = twiceArea.multiply(BigDecimal.valueOf(3));
    return new Point2D(
        momentX.divide(divisor, MathContext.DECIMAL128).doubleValue(),
        momentY.divide(divisor, MathContext.DECIMAL128).doubleValue());
  }
}
