package com.nikolat24.geometry.model;

import static java.math.BigDecimal.valueOf;
import static java.math.MathContext.DECIMAL128;

import com.nikolat24.geometry.util.Epsilon;
import com.nikolat24.geometry.util.GeometryException;
import java.math.BigDecimal;
import java.util.Optional;

public record Line2D(Point2D point, Vector2D direction) {
  public Line2D {
    java.util.Objects.requireNonNull(point, "point");
    if (direction.dx() == 0 && direction.dy() == 0)
      throw new GeometryException("Line direction cannot be zero");
  }

  public static Line2D through(Point2D a, Point2D b) {
    return new Line2D(a, a.vectorTo(b));
  }

  public Point2D at(double t) {
    return new Point2D(
        Math.fma(t, direction.dx(), point.x()), Math.fma(t, direction.dy(), point.y()));
  }

  public boolean isParallel(Line2D other) {
    return Epsilon.isZero(direction.normalize().cross(other.direction.normalize()));
  }

  public double distanceTo(Point2D p) {
    return equation().distanceTo(p);
  }

  public Point2D projection(Point2D p) {
    Line2D perpendicular = new Line2D(p, direction.perpendicular());
    return equation().solve(perpendicular.equation());
  }

  public Optional<Point2D> intersection(Line2D other) {
    if (isParallel(other)) return Optional.empty();
    return Optional.of(equation().solve(other.equation()));
  }

  // Use ax + by = c. Keep products and differences in decimal until division so
  // that a distant anchor cannot erase a small intersection near the origin.
  private Equation equation() {
    BigDecimal a = valueOf(-direction.dy()), b = valueOf(direction.dx());
    BigDecimal c = a.multiply(valueOf(point.x())).add(b.multiply(valueOf(point.y())));
    return new Equation(a, b, c);
  }

  private record Equation(BigDecimal a, BigDecimal b, BigDecimal c) {
    double distanceTo(Point2D p) {
      BigDecimal value = a.multiply(valueOf(p.x())).add(b.multiply(valueOf(p.y())));
      BigDecimal length = a.multiply(a).add(b.multiply(b)).sqrt(DECIMAL128);
      return value.subtract(c).abs().divide(length, DECIMAL128).doubleValue();
    }

    Point2D solve(Equation other) {
      BigDecimal determinant = a.multiply(other.b).subtract(b.multiply(other.a));
      BigDecimal x = c.multiply(other.b).subtract(b.multiply(other.c));
      BigDecimal y = a.multiply(other.c).subtract(c.multiply(other.a));
      return new Point2D(
          x.divide(determinant, DECIMAL128).doubleValue(),
          y.divide(determinant, DECIMAL128).doubleValue());
    }
  }
}
