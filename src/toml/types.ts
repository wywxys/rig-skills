export interface RigToml {
  project: {
    name: string;
    description?: string;
  };
  skills: {
    requires: string[];
    rules?: SkillRules;
  };
  platforms: {
    targets: string[];
  };
}

export interface SkillRules {
  enable_if_exists?: EnableIfExistsRule[];
  disable?: string[];
}

export interface EnableIfExistsRule {
  file: string;
  skill: string;
}
