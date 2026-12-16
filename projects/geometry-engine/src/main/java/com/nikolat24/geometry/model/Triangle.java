package com.nikolat24.geometry.model;

import com.nikolat24.geometry.util.Epsilon;
import com.nikolat24.geometry.util.GeometryException;
import java.math.BigDecimal;
import java.math.MathContext;

public record Triangle(Point2D a, Point2D b, Point2D c) {
  public Triangle {
    if (Epsilon.isZero(a.signedDoubleArea(b, c))) {
      throw new GeometryException("Triangle points must not be collinear");
    }
  }

  public double area() {
    return a.signedDoubleArea(b, c).abs().divide(BigDecimal.valueOf(2)).doubleValue();
  }

  public double perimeter() {
    return a.distanceTo(b) + b.distanceTo(c) + c.distanceTo(a);
  }

  public Point2D centroid() {
    return new Point2D(mean(a.x(), b.x(), c.x()), mean(a.y(), b.y(), c.y()));
  }

  private static double mean(double a, double b, double c) {
    BigDecimal sum = BigDecimal.valueOf(a).add(BigDecimal.valueOf(b)).add(BigDecimal.valueOf(c));
    return sum.divide(BigDecimal.valueOf(3), MathContext.DECIMAL128).doubleValue();
  }

  public boolean isRight() {
    // Test the cosine of each angle so that the tolerance is independent of scale.
    Vector2D ab = a.vectorTo(b).normalize();
    Vector2D bc = b.vectorTo(c).normalize();
    Vector2D ca = c.vectorTo(a).normalize();
    return Epsilon.isZero(ab.dot(bc)) || Epsilon.isZero(bc.dot(ca)) || Epsilon.isZero(ca.dot(ab));
  }
}
