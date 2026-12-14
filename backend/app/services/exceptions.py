class SkillSwapError(Exception):
    def __init__(self, detail: str, status_code: int = 400, code: str = "BAD_REQUEST"):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code
        self.code = code


class NotFoundError(SkillSwapError):
    def __init__(self, detail: str):
        super().__init__(detail, status_code=404, code="NOT_FOUND")


class ConflictError(SkillSwapError):
    def __init__(self, detail: str):
        super().__init__(detail, status_code=409, code="CONFLICT")


class ForbiddenError(SkillSwapError):
    def __init__(self, detail: str):
        super().__init__(detail, status_code=403, code="FORBIDDEN")


class UnauthorizedError(SkillSwapError):
    def __init__(self, detail: str = "Authentication required."):
        super().__init__(detail, status_code=401, code="UNAUTHORIZED")


class BusinessRuleError(SkillSwapError):
    def __init__(self, detail: str, code: str = "BUSINESS_RULE_VIOLATION"):
        super().__init__(detail, status_code=400, code=code)
