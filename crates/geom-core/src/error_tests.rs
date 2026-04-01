use super::*;

#[test]
fn constructs_new_error() {
    let err = CoreError::new(ErrorCode::DegeneratePolygon, "bad polygon", Some(3));
    assert_eq!(err.code, ErrorCode::DegeneratePolygon);
    assert_eq!(err.message, "bad polygon");
    assert_eq!(err.step_index, Some(3));
}

#[test]
fn constructs_internal_error() {
    let err = CoreError::internal("internal");
    assert_eq!(err.code, ErrorCode::InternalGeometryError);
    assert_eq!(err.message, "internal");
    assert_eq!(err.step_index, None);
}
