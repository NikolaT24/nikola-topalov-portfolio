package com.nikolat24.geometry.engine;

import com.nikolat24.geometry.algorithms.GeometryAlgorithms;
import com.nikolat24.geometry.model.Line2D;
import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.model.Polygon;
import com.nikolat24.geometry.model.Triangle;
import com.nikolat24.geometry.util.GeometryException;
import java.util.List;
import java.util.Optional;

public class GeometryEngine {
  public double distance(Point2D a, Point2D b) {
    return a.distanceTo(b);
  }

  public double triangleArea(Point2D a, Point2D b, Point2D c) {
    return new Triangle(a, b, c).area();
  }

  public Optional<Point2D> lineIntersection(Line2D a, Line2D b) {
    return GeometryAlgorithms.intersection(a, b);
  }

  public Polygon hull(List<Point2D> points) {
    List<Point2D> boundary = GeometryAlgorithms.convexHull(points);
    if (boundary.size() < 3) {
      throw new GeometryException("A polygon needs at least three distinct, non-collinear points");
    }
    return new Polygon(boundary);
  }

  public String summarize(Polygon polygon) {
    return "Polygon[vertices="
        + polygon.vertices().size()
        + ", area="
        + polygon.area()
        + ", perimeter="
        + polygon.perimeter()
        + "]";
  }
}
